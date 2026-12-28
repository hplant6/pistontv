import { readdir, readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { OwnVoice } from '../shared/claudeVoices'

// Voices of your own for the Claude app, beside Kokoro's: each a folder in EXTRA_DIR with a Piper model made ready for
// sherpa-onnx (model.onnx, tokens.txt) and a voice.json with its name, what it says when it's picked ("hello") and, if
// wanted, how it speaks (noiseScale, noiseScaleW, lengthScale). Or a robot of your own: just a voice.json with its settings
// under "robot" (what they are: DIALS in scripts/robot-voice.cjs). Only on the machine they're put on: pistonTV ships none.

export const EXTRA_DIR = join(homedir(), '.local', 'share', 'steamtv', 'voice', 'extra')

/** The voices there are, by name; a folder with anything missing or unreadable is left out. */
export async function ownVoices(dir = EXTRA_DIR): Promise<OwnVoice[]> {
  const found = await Promise.all(
    (await readdir(dir).catch(() => [])).map(async (id): Promise<OwnVoice | null> => {
      // The worker's told it by its folder's name, on a line of its own.
      if (!/^[a-z][\w-]*$/i.test(id)) return null
      try {
        const about = JSON.parse(await readFile(join(dir, id, 'voice.json'), 'utf8')) as { name?: unknown; hello?: unknown; robot?: unknown }
        const robot = typeof about.robot === 'object' && about.robot !== null
        if (!robot) await Promise.all(['model.onnx', 'tokens.txt'].map((f) => stat(join(dir, id, f))))
        return { id, name: typeof about.name === 'string' ? about.name : id, hello: typeof about.hello === 'string' ? about.hello : undefined }
      } catch {
        return null
      }
    })
  )
  return found.filter((v): v is OwnVoice => v !== null).sort((a, b) => a.name.localeCompare(b.name))
}
