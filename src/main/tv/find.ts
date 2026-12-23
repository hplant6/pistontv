import { createSocket } from 'node:dgram'
import { homeAddress, type FoundTv } from './link'
import { identifyRoku } from './roku'
import { identifySony } from './sony'

/** What each brand answers to in a network search (SSDP). */
const SEARCHES = ['urn:schemas-sony-com:service:ScalarWebAPI:1', 'roku:ecp']

/** The TV at an address, whichever brand it is. */
export async function tvAt(ip: string): Promise<FoundTv | null> {
  const [sony, roku] = await Promise.all([identifySony(ip), identifyRoku(ip)])
  return sony ?? roku
}

/** TVs on the network that pistonTV can control: those answering within a couple of seconds. */
export function findTvs(waitMs = 2500): Promise<FoundTv[]> {
  return new Promise((resolve) => {
    const addresses = new Set<string>()
    const socket = createSocket('udp4')
    let finished = false
    const done = (): void => {
      if (finished) return
      finished = true
      try {
        socket.close()
      } catch {
        // Already closed.
      }
      Promise.all([...addresses].map(tvAt)).then((tvs) => {
        const byId = new Map(tvs.filter((tv): tv is FoundTv => !!tv).map((tv) => [tv.id, tv]))
        resolve([...byId.values()])
      })
    }
    socket.on('error', done)
    socket.on('message', (_message, from) => {
      if (homeAddress(from.address)) addresses.add(from.address)
    })
    socket.bind(() => {
      const search = (): void => {
        if (finished) return
        for (const st of SEARCHES)
          socket.send(`M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 1\r\nST: ${st}\r\n\r\n`, 1900, '239.255.255.250', () => undefined)
      }
      // Twice: a search packet can get lost.
      search()
      setTimeout(search, 600)
      setTimeout(done, waitMs)
    })
  })
}
