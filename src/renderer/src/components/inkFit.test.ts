import { expect, it } from 'vitest'
import { fitName } from './inkFit'

const measure = (text: string): number => text.length * 0.44
const room = { width: 940, height: 500, most: 400, line: 0.86 }

it('sets a name as large as its room allows, whole and in order', () => {
  for (const name of ['Ico', 'Super Metroid', 'Castlevania - Symphony Of The Night', 'The Legend of Zelda: Ocarina of Time 3D', 'Supercalifragilisticexpialidocious', "Buck Rogers: Planet of Zoom and the Very Long Subtitle That Never Ends at All, Part II"]) {
    const { lines, size } = fitName(name, measure, room)
    expect(lines.join(' ')).toBe(name.replace(' - ', ' '))
    expect(size).toBeGreaterThan(40)
    expect(size).toBeLessThanOrEqual(room.most)
    expect(Math.max(...lines.map(measure)) * size).toBeLessThanOrEqual(room.width)
    expect(lines.length * room.line * size).toBeLessThanOrEqual(room.height)
  }
  expect(fitName('Super Metroid', measure, room).lines).toEqual(['Super', 'Metroid'])
  expect(fitName('Ico', measure, room).lines).toEqual(['Ico'])
  expect(fitName('-', measure, room).lines).toEqual(['-'])
})
