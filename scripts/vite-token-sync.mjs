// 개발 서버(npm run dev)가 켜져 있는 동안 디자인 토큰을 저절로 맞춘다.
//
// 피그마 → Tokens Studio 로 푸시하면 깃허브의 design-system 이 바뀌고, GitHub Actions 가
// build/css/tokens*.css 를 다시 만들어 올린다. 이 플러그인은 옆 폴더(../design-system)에서
// 그 변경을 주기적으로 받아(git fetch → fast-forward) src/tokens.css · src/tokens-dark.css 로
// 복사한다. 그러면 Vite 가 css 를 바로 갈아 끼워 화면에 반영된다 — 새로고침도 필요 없다.
//
// 안전장치
// - design-system 폴더가 없거나 git 저장소가 아니면 아무것도 하지 않는다(다른 컴퓨터 · CI).
// - design-system 에 커밋 안 한 수정(추적 중인 파일)이 있으면 받아오지 않는다 — 손으로 고치던 걸 덮지 않게.
// - fast-forward 로만 받는다. 갈라졌으면 건너뛰고 알린다.
// - 로컬에서 `node build.js` 로 새로 빌드한 것도 같은 방법으로 복사된다(build/css 와 src 가 다르면 복사).
import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const FILES = ['tokens.css', 'tokens-dark.css']
const INTERVAL_MS = 30_000

export default function tokenSync({ dsDir = path.resolve('../design-system'), srcDir = path.resolve('src') } = {}) {
  return {
    name: 'design-token-sync',
    apply: 'serve',
    configureServer(server) {
      if (process.env.TOKEN_SYNC === 'off') return
      // 화면을 띄우지 않는 서버(점검 스크립트의 middlewareMode 등)에서는 돌지 않는다 — 타이머가 남아 점검이 끝나지 않았다
      if (!server.httpServer) return
      if (!fs.existsSync(path.join(dsDir, '.git'))) return
      const log = (msg) => server.config.logger.info(`[토큰] ${msg}`, { timestamp: true })
      const git = (...args) => run('git', ['-C', dsDir, ...args], { timeout: 20_000 }).then((r) => r.stdout.trim())

      const copyIfChanged = () => {
        const changed = []
        for (const f of FILES) {
          const from = path.join(dsDir, 'build/css', f)
          const to = path.join(srcDir, f)
          if (!fs.existsSync(from)) continue
          const next = fs.readFileSync(from, 'utf8')
          if (fs.existsSync(to) && fs.readFileSync(to, 'utf8') === next) continue
          fs.writeFileSync(to, next)
          changed.push(f)
        }
        if (changed.length) log(`${changed.join(' · ')} 를 design-system 에서 복사했습니다`)
      }

      let busy = false
      let warned = ''
      const tick = async () => {
        if (busy) return
        busy = true
        try {
          await git('fetch', '-q', 'origin')
          const branch = await git('rev-parse', '--abbrev-ref', 'HEAD')
          const [ahead, behind] = (await git('rev-list', '--left-right', '--count', `HEAD...origin/${branch}`)).split(/\s+/).map(Number)
          if (behind > 0) {
            const dirty = await git('status', '--porcelain', '--untracked-files=no')
            const why = dirty ? '커밋 안 한 수정이 있어' : ahead > 0 ? '로컬 커밋과 갈라져 있어' : ''
            if (why) {
              if (warned !== why) log(`design-system 에 새 토큰이 있지만 ${why} 받지 않았습니다 — 정리하면 다시 받습니다`)
              warned = why
            } else {
              await git('merge', '-q', '--ff-only', `origin/${branch}`)
              log(`design-system 새 토큰을 받았습니다 (${await git('log', '-1', '--format=%h %s')})`)
              warned = ''
            }
          }
        } catch (e) {
          if (warned !== 'error') log(`design-system 을 확인하지 못했습니다: ${String(e.message || e).split('\n')[0]}`)
          warned = 'error'
        } finally {
          copyIfChanged()
          busy = false
        }
      }

      tick()
      const timer = setInterval(tick, INTERVAL_MS)
      timer.unref() // 이 타이머 하나 때문에 node 가 꺼지지 못하는 일이 없게
      server.httpServer.once('close', () => clearInterval(timer))
    },
  }
}
