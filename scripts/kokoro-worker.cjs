// SPDX-License-Identifier: GPL-3.0-or-later (sherpa-onnx, loaded below, has eSpeak NG built in; pistonTV itself is
// another program, under LICENSE.md, that starts this one and talks to it over stdin and stdout).
//
// The Claude app's voice: Kokoro (through sherpa-onnx), run apart from pistonTV (Electron as plain
// Node) so a crash in the engine can't take pistonTV with it, and its work doesn't hold up
// pistonTV's main process. Loads the model once, then reads a sentence a line on stdin, writes
// each as a WAV in the output folder and prints its path, in order. Shipped beside the app by
// scripts/kokoro.sh; started by src/main/speech.ts.
//
//   worker.cjs <model dir> <output dir> <speaker id> [speed] [threads] [Japanese speaker id]
//
// A line starting "@3 " is said by speaker 3 instead; "@robot-trio ", by one of robot-voice.cjs's; "@name ", by the voice of your own in extra/name
// beside the model (src/main/ownVoices.ts).

const { readFileSync } = require('node:fs')
const { dirname, join } = require('node:path')
const { createInterface } = require('node:readline')
const sherpa = require('sherpa-onnx-node')
const { spawnSync } = require('node:child_process')
const { ROBOTS, dials, effect, level } = require('./robot-voice.cjs')

const [modelDir, outDir, sid, speed = '1', threads = '4', jaSid = '37'] = process.argv.slice(2)

/** One engine per language: Kokoro's eSpeak fallback is set to a single one when it's made. */
function engine(lang, lexicon = 'lexicon-gb-en.txt') {
  return new sherpa.OfflineTts({
    model: {
      kokoro: {
        model: join(modelDir, 'model.onnx'),
        voices: join(modelDir, 'voices.bin'),
        tokens: join(modelDir, 'tokens.txt'),
        // How words are said, British or American, from the lexicon; words it doesn't have, spelled out by eSpeak.
        lexicon: join(modelDir, lexicon),
        dataDir: join(modelDir, 'espeak-ng-data'),
        lang
      },
      numThreads: Number(threads),
      provider: 'cpu'
    },
    maxNumSentences: 1
  })
}

/** Speakers 0 to 19 are American; each accent's engine is made the first time it's needed. */
const engines = {}
const english = (speaker) => (Number(speaker) < 20 ? (engines.us ??= engine('en-us', 'lexicon-us-en.txt')) : (engines.gb ??= engine('en')))

/** A voice of your own: a robot's settings, or a Piper model, which eSpeak's data (Kokoro's copy) sounds the words out for. */
const own = {}
function ownVoice(name) {
  if (own[name]) return own[name]
  const dir = join(dirname(modelDir), 'extra', name)
  const { robot: settings, noiseScale = 0.667, noiseScaleW = 0.8, lengthScale = 1 } = JSON.parse(readFileSync(join(dir, 'voice.json'), 'utf8'))
  if (settings) return (own[name] = robot(settings))
  const tts = new sherpa.OfflineTts({
    model: {
      vits: { model: join(dir, 'model.onnx'), tokens: join(dir, 'tokens.txt'), dataDir: join(modelDir, 'espeak-ng-data'), noiseScale, noiseScaleW, lengthScale },
      numThreads: Number(threads),
      provider: 'cpu'
    },
    maxNumSentences: 1
  })
  return (own[name] = {
    generate(request) {
      const { samples, sampleRate } = tts.generate({ ...request, sid: 0 })
      return { samples: level(samples), sampleRate }
    }
  })
}
/** A robot: the words from one of Kokoro's voices, or eSpeak NG's, with its settings' effects on them. */
function robot(settings) {
  const made = dials(settings)
  const { speaker, speed: pace, size } = made
  return {
    generate(request) {
      const speed = (request.speed * pace) / size
      let words
      if (typeof speaker === 'number') words = english(speaker).generate({ ...request, sid: speaker, speed })
      else {
        try {
          words = espeakSay(request.text, speed, made)
        } catch (err) {
          // No espeak-ng here (it isn't on every system): a Kokoro robot says it instead of nothing.
          process.stderr.write(`kokoro: ${err}; Cyborg instead\n`)
          return robot(ROBOTS['robot-cyborg']).generate(request)
        }
      }
      return { samples: level(effect(words.samples, words.sampleRate, made)), sampleRate: Math.round(words.sampleRate * size) }
    }
  }
}
/** eSpeak NG's words, as samples; throws when there's no espeak-ng to run (SteamOS has it; STEAMTV_ESPEAK names another). */
function espeakSay(text, speed, { speaker, voicePitch, range, gap }) {
  const args = ['-v', `en-us+${speaker}`, '-s', String(Math.round(136 * speed)), '-p', String(Math.round(voicePitch)), '-P', String(Math.round(range)), '-g', String(Math.round(gap)), '--stdout', text]
  const run = spawnSync(process.env.STEAMTV_ESPEAK || 'espeak-ng', args, { maxBuffer: 64 << 20 })
  if (run.status !== 0 || !run.stdout?.length) throw new Error(`espeak-ng: ${run.error ?? run.stderr}`)
  const wav = run.stdout
  const sampleRate = wav.readUInt32LE(24)
  // The samples after the "data" chunk's header (espeak-ng's own header can be longer than 44 bytes).
  const at = wav.indexOf('data', 12) + 8
  const samples = new Float32Array((wav.length - at) >> 1)
  for (let i = 0; i < samples.length; i++) samples[i] = wav.readInt16LE(at + i * 2) / 32768
  return { samples, sampleRate }
}
const voiceFor = (speaker) =>
  /^\d+$/.test(speaker) ? english(speaker) : Object.hasOwn(ROBOTS, speaker) ? robot(ROBOTS[speaker]) : ownVoice(speaker)
// Loaded now, to be ready for the first sentence.
if (!Object.hasOwn(ROBOTS, sid)) voiceFor(sid)
else if (typeof ROBOTS[sid].speaker === 'number') english(ROBOTS[sid].speaker)
// Japanese (kana, which eSpeak reads; it skips most kanji) gets its own engine and voice, made the first time it's needed.
let japanese = null
const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff]/

let n = 0
createInterface({ input: process.stdin }).on('line', (line) => {
  const [, voice, text] = line.trim().match(/^(?:@([\w-]+) )?(.*)$/)
  const speaker = voice ?? sid
  if (!text) return
  try {
    // A copied buffer: Electron's memory sandbox refuses the external one sherpa-onnx hands back by default.
    const ja = JAPANESE.test(text)
    if (ja) japanese ??= engine('ja')
    const audio = (ja ? japanese : voiceFor(speaker)).generate({ text, sid: Number(ja ? jaSid : speaker), speed: Number(speed), enableExternalBuffer: false })
    const file = join(outDir, `${String(++n).padStart(5, '0')}.wav`)
    sherpa.writeWave(file, { samples: audio.samples, sampleRate: audio.sampleRate })
    process.stdout.write(`${file}\n`)
  } catch (err) {
    // Said nothing for this one: an empty line keeps pistonTV's count of what's on its way right.
    process.stderr.write(`kokoro: ${err}\n`)
    process.stdout.write('\n')
  }
})
