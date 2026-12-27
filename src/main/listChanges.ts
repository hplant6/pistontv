import type { GamePlaylist, PlaylistPlace } from '../shared/types'
import { ChangeError, registerStore, type Proposal } from './appChanges'
import { readFavorites, toggleFavorite } from './history'
import { musicFavorites, toggleFavoriteSong } from './musicFavorites'
import { editedPlaylist, keptPlaylist, putPlaylist } from './musicPlaylists'
import { putGamePlaylist, readPlaylists, withItems } from './playlists'

// Playlists and favorites, changed by asking: things put in and taken out, renamed, liked. Never deleted. Each is
// kept in a file of its own; these tell appChanges.ts how to read one and put it back.

registerStore('playlist', {
  read: async (id) => (await readPlaylists()).find((p) => p.id === id) ?? null,
  write: async (_id, value) => (value ? putGamePlaylist(value as GamePlaylist) : undefined)
})
registerStore('songs', { read: keptPlaylist, write: putPlaylist })
registerStore('favorite', {
  read: async (id) => (await readFavorites()).includes(id),
  write: async (id, on) => void ((await readFavorites()).includes(id) !== on && (await toggleFavorite(id)))
})
const liked = async (path: string): Promise<boolean> => (await musicFavorites()).songs.some((s) => s.path === path)
registerStore('liked', { read: liked, write: async (path, on) => void ((await liked(path)) !== on && (await toggleFavoriteSong(path))) })

/** A game, film, show or song, by its id (a song's is its path). */
export interface Thing {
  id: string
  title: string
}
export interface ListEdit {
  title?: unknown
  add: Thing[]
  remove: Thing[]
  name?: string
  showOn?: PlaylistPlace[]
  /** Chosen by the assistant ("take out anything short"), so shown before it's done. */
  chosen?: boolean
}

/** This many in or out is done at once. */
const SMALL = 3
const list = (things: Thing[], most = 8): string => (things.length > most + 1 ? `${things.slice(0, most).map((t) => t.title).join(', ')} and ${things.length - most} more` : things.map((t) => t.title).join(', '))

/** `playlist` as it is now: its things, and whether it's one of songs. */
export function proposeList(playlist: { id: string; name: string; has: string[]; music: boolean; places?: string }, edit: ListEdit, placeNames: (places: PlaylistPlace[]) => string): Proposal & { small: boolean } {
  const add = edit.add.filter((t) => !playlist.has.includes(t.id))
  const remove = edit.remove.filter((t) => playlist.has.includes(t.id))
  const name = edit.name && edit.name !== playlist.name ? edit.name : undefined
  const n = playlist.has.length + add.length - remove.length
  if (remove.length && n === 0) throw new ChangeError('That would leave it empty. To delete a playlist, they use Settings → Home (or the Music tab, for songs).')
  const lines = [
    name && `Renames ${playlist.name} to ${name}`,
    add.length && `Adds ${list(add)}`,
    remove.length && `Takes out ${list(remove)}`,
    edit.showOn && `Shows ${edit.showOn.length ? `on ${placeNames(edit.showOn)}` : 'nowhere for now'}`,
    (add.length || remove.length) && `${n} in it then`
  ].filter((l): l is string => !!l)
  if (!lines.length) throw new ChangeError(edit.add.length ? 'Those are in it already.' : edit.remove.length ? 'Those aren’t in it.' : 'Nothing to change.')
  const key = `${playlist.music ? 'songs' : 'playlist'}:${playlist.id}`
  return {
    card: { title: String(edit.title ?? '').replace(/["“”]/g, '').trim().slice(0, 60) || playlist.name, lines },
    data: async () => {
      if (playlist.music) return { [key]: await editedPlaylist(playlist.id, { add: add.map((t) => t.id), remove: remove.map((t) => t.id), name, home: edit.showOn?.includes('home') }) }
      const all = await readPlaylists()
      const added = withItems(all, playlist.id, add.map((t) => t.id), true).next
      const now = withItems(added, playlist.id, remove.map((t) => t.id), false).next.find((p) => p.id === playlist.id)
      if (!now) throw new ChangeError('That playlist is gone.')
      return { [key]: { ...now, ...(name && { name }), ...(edit.showOn && { showOn: edit.showOn }) } }
    },
    small: !edit.chosen && add.length + remove.length <= SMALL
  }
}

export async function proposeFavorites(things: (Thing & { song?: boolean })[], on: boolean, chosen: boolean): Promise<Proposal & { small: boolean }> {
  const favorites = new Set(await readFavorites())
  const songs = new Set((await musicFavorites()).songs.map((s) => s.path))
  const change = things.filter((t) => (t.song ? songs : favorites).has(t.id) !== on)
  if (!change.length) throw new ChangeError(on ? 'They’re favorites already.' : 'None of those are favorites.')
  return {
    card: { title: on ? 'Add to favorites' : 'Take off favorites', lines: [`${on ? 'Adds' : 'Takes off'} ${list(change)}`] },
    data: async () => Object.fromEntries(change.map((t) => [`${t.song ? 'liked' : 'favorite'}:${t.id}`, on])),
    small: !chosen && change.length <= SMALL
  }
}
