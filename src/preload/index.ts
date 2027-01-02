import { contextBridge, ipcRenderer } from 'electron'
import type { ClaudeEvent, SpokenLine, ClaudeLoginState, GooglePhotosProgress, MusicIndexStatus, ScraperStatus, SteamTvApi, TranslatorEvent, UpdateState, VoicePurpose, VoiceState, ArtProgress } from '../shared/types'

const api: SteamTvApi = {
  isSteamDeck: ipcRenderer.sendSync('device:isSteamDeck') === true,
  getHome: () => ipcRenderer.invoke('home:get'),
  getWeather: () => ipcRenderer.invoke('weather:get'),
  getSunTimes: () => ipcRenderer.invoke('sun:get'),
  launch: (kind, id, name) => ipcRenderer.invoke('launch', kind, id, name),
  quit: () => ipcRenderer.invoke('quit'),
  power: (action) => ipcRenderer.invoke('power', action),
  sleepBlocker: () => ipcRenderer.invoke('power:sleepBlocker'),
  stepVolume: (direction) => ipcRenderer.invoke('volume:step', direction),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  getAvailableTabs: () => ipcRenderer.invoke('tabs:available'),
  getTab: (tab) => ipcRenderer.invoke('tab:get', tab),
  setRecentsLayout: (tab, layout) => ipcRenderer.invoke('settings:recentsLayout', tab, layout),
  setFavoritesLayout: (layout) => ipcRenderer.invoke('settings:favoritesLayout', layout),
  setBraveSearchKey: (key) => ipcRenderer.invoke('settings:braveSearchKey', key),
  setSteamGridDbKey: (key) => ipcRenderer.invoke('settings:steamGridDbKey', key),
  setSteamGridDbAsked: () => ipcRenderer.invoke('settings:steamGridDbAsked'),
  setMusic: (kind, choice) => ipcRenderer.invoke('settings:music', kind, choice),
  setPlaylists: (playlists) => ipcRenderer.invoke('settings:playlists', playlists),
  setMusicVolume: (kind, volume) => ipcRenderer.invoke('settings:musicVolume', kind, volume),
  setMusicLevel: (level) => ipcRenderer.invoke('settings:musicLevel', level),
  setAmbienceLevel: (level) => ipcRenderer.invoke('settings:ambienceLevel', level),
  setMusicVisualizer: (look) => ipcRenderer.invoke('settings:musicVisualizer', look),
  setMusicCoverMotion: (motion) => ipcRenderer.invoke('settings:musicCoverMotion', motion),
  setMusicVisualizerPower: (power) => ipcRenderer.invoke('settings:musicVisualizerPower', power),
  musicFiles: {
    add: (path, kind) => ipcRenderer.invoke('music:add', path, kind)
  },
  browseFiles: (dir, kind) => ipcRenderer.invoke('files:browse', dir, kind),
  openFile: (path) => ipcRenderer.invoke('files:open', path),
  pasteFile: (source, folder, move) => ipcRenderer.invoke('files:paste', source, folder, move),
  onPasteProgress: (callback) => {
    const listener = (_event: unknown, percent: number): void => callback(percent)
    ipcRenderer.on('files:pasteProgress', listener)
    return () => ipcRenderer.removeListener('files:pasteProgress', listener)
  },
  onResume: (callback) => {
    const listener = (): void => callback()
    ipcRenderer.on('power:resume', listener)
    return () => ipcRenderer.removeListener('power:resume', listener)
  },
  addBackdrop: (path) => ipcRenderer.invoke('backdrops:add', path),
  removeBackdrop: (file) => ipcRenderer.invoke('backdrops:remove', file),
  setBackdropShuffleOff: (files) => ipcRenderer.invoke('backdrops:shuffleOff', files),
  getBackdrop: () => ipcRenderer.invoke('backdrop:get'),
  setBackdrop: (style, file) => ipcRenderer.invoke('settings:backdrop', style, file),
  setHomeBackdrop: (style) => ipcRenderer.invoke('settings:homeBackdrop', style),
  setTabBackdrop: (tab, style) => ipcRenderer.invoke('settings:tabBackdrop', tab, style),
  setTunnelColors: (colors) => ipcRenderer.invoke('settings:tunnelColors', colors),
  setDotWave: (options) => ipcRenderer.invoke('settings:dotWave', options),
  setHexFieldColor: (color) => ipcRenderer.invoke('settings:hexFieldColor', color),
  setDriftColor: (color) => ipcRenderer.invoke('settings:driftColor', color),
  setStudioColor: (color) => ipcRenderer.invoke('settings:studioColor', color),
  setDiamondColor: (color) => ipcRenderer.invoke('settings:diamondColor', color),
  setConsoleBackdropQuality: (quality) => ipcRenderer.invoke('settings:consoleBackdropQuality', quality),
  setSpinningConsoles: (on) => ipcRenderer.invoke('settings:spinningConsoles', on),
  setStudioMotion: (on) => ipcRenderer.invoke('settings:studioMotion', on),
  setBackdropQuality: (quality) => ipcRenderer.invoke('settings:backdropQuality', quality),
  setPanelEffects: (effects) => ipcRenderer.invoke('settings:panelEffects', effects),
  setPerformancePreset: (tier) => ipcRenderer.invoke('settings:performancePreset', tier),
  setDriftSpeed: (speed) => ipcRenderer.invoke('settings:driftSpeed', speed),
  setBackdropTime: (time) => ipcRenderer.invoke('settings:backdropTime', time),
  getMusic: () => ipcRenderer.invoke('music:get'),
  musicTrackUrl: (file) => ipcRenderer.invoke('music:trackUrl', file),
  getScreensaver: () => ipcRenderer.invoke('screensaver:get'),
  setScreensaverDelay: (minutes) => ipcRenderer.invoke('settings:screensaverDelay', minutes),
  setScreensaverStyle: (style) => ipcRenderer.invoke('settings:screensaverStyle', style),
  setMuseumShows: (shows) => ipcRenderer.invoke('settings:museumShows', shows),
  setScreensaverClock: (spot) => ipcRenderer.invoke('settings:screensaverClock', spot),
  setScreensaverDetails: (on) => ipcRenderer.invoke('settings:screensaverDetails', on),
  photoTaken: (url) => ipcRenderer.invoke('screensaver:photoTaken', url),
  setScreensaverSources: (sources) => ipcRenderer.invoke('settings:screensaverSources', sources),
  setSleepOnControllerOff: (on) => ipcRenderer.invoke('settings:sleepOnControllerOff', on),
  location: {
    get: () => ipcRenderer.invoke('location:get'),
    search: (query) => ipcRenderer.invoke('location:search', query),
    set: (place) => ipcRenderer.invoke('location:set', place),
    setUnit: (unit) => ipcRenderer.invoke('location:unit', unit)
  },
  getBattery: () => ipcRenderer.invoke('battery:get'),
  getSystemStats: () => ipcRenderer.invoke('system-stats:get'),
  clock: {
    get: () => ipcRenderer.invoke('clock:get'),
    set: (corners) => ipcRenderer.invoke('clock:set', corners)
  },
  setups: {
    list: () => ipcRenderer.invoke('setups:list'),
    save: (name) => ipcRenderer.invoke('setups:save', name),
    use: (id) => ipcRenderer.invoke('setups:use', id),
    update: (id) => ipcRenderer.invoke('setups:update', id),
    rename: (id, name) => ipcRenderer.invoke('setups:rename', id, name),
    remove: (id) => ipcRenderer.invoke('setups:remove', id),
    heard: (text) => ipcRenderer.invoke('setups:heard', text)
  },
  theme: {
    get: () => ipcRenderer.invoke('theme:get'),
    set: (id) => ipcRenderer.invoke('theme:set', id),
    setSlate: (options) => ipcRenderer.invoke('theme:setSlate', options),
    setInk: (options) => ipcRenderer.invoke('theme:setInk', options),
    setSignal: (options) => ipcRenderer.invoke('theme:setSignal', options),
    setIron: (options) => ipcRenderer.invoke('theme:setIron', options),
    setToy: (options) => ipcRenderer.invoke('theme:setToy', options),
    setStripes: (options) => ipcRenderer.invoke('theme:setStripes', options),
    setViews: (views) => ipcRenderer.invoke('theme:setViews', views)
  },
  tabs: {
    get: () => ipcRenderer.invoke('tabs:settings'),
    set: (arrangement, off) => ipcRenderer.invoke('tabs:set', arrangement, off),
    setScroll: (on) => ipcRenderer.invoke('tabs:setScroll', on),
    systems: () => ipcRenderer.invoke('tabs:systems'),
    saveCustom: (tab) => ipcRenderer.invoke('tabs:saveCustom', tab),
    deleteCustom: (id) => ipcRenderer.invoke('tabs:deleteCustom', id),
    splitArcade: (on) => ipcRenderer.invoke('tabs:splitArcade', on),
    arcadeExtras: {
      get: () => ipcRenderer.invoke('tabs:arcadeExtras'),
      set: (extras) => ipcRenderer.invoke('tabs:setArcadeExtras', extras)
    },
    ofGame: (id) => ipcRenderer.invoke('tabs:ofGame', id)
  },
  intro: {
    get: () => ipcRenderer.invoke('intro:get'),
    opening: () => ipcRenderer.invoke('intro:opening'),
    set: (choice) => ipcRenderer.invoke('intro:set', choice),
    add: (path) => ipcRenderer.invoke('intro:add', path),
    remove: (file) => ipcRenderer.invoke('intro:remove', file)
  },
  updates: {
    get: () => ipcRenderer.invoke('update:get'),
    check: () => ipcRenderer.invoke('update:check'),
    install: () => ipcRenderer.invoke('update:install'),
    later: (version) => ipcRenderer.invoke('update:later', version),
    dismiss: (version) => ipcRenderer.invoke('update:dismiss', version),
    setCounted: (on) => ipcRenderer.invoke('update:counted', on),
    onAvailable: (callback) => {
      const listener = (_event: unknown, state: UpdateState): void => callback(state)
      ipcRenderer.on('update:available', listener)
      return () => ipcRenderer.removeListener('update:available', listener)
    },
    onProgress: (callback) => {
      const listener = (_event: unknown, percent: number): void => callback(percent)
      ipcRenderer.on('update:progress', listener)
      return () => ipcRenderer.removeListener('update:progress', listener)
    }
  },
  systemUpdates: {
    list: () => ipcRenderer.invoke('system-updates:list'),
    install: () => ipcRenderer.invoke('system-updates:install'),
    onProgress: (callback) => {
      const listener = (_event: unknown, line: string): void => callback(line)
      ipcRenderer.on('system-updates:progress', listener)
      return () => ipcRenderer.removeListener('system-updates:progress', listener)
    }
  },
  welcome: {
    seen: () => ipcRenderer.invoke('welcome:seen'),
    done: () => ipcRenderer.invoke('welcome:done')
  },
  appSetup: {
    install: (id) => ipcRenderer.invoke('appSetup:install', id),
    addToSteam: (ids) => ipcRenderer.invoke('appSetup:addToSteam', ids),
    onProgress: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, line: string): void => callback(line)
      ipcRenderer.on('appSetup:progress', listener)
      return () => ipcRenderer.removeListener('appSetup:progress', listener)
    }
  },
  toggleFavoriteApp: (id) => ipcRenderer.invoke('apps:favorite', id),
  setControls: (controls) => ipcRenderer.invoke('settings:controls', controls),
  setSubtitleStyle: (style) => ipcRenderer.invoke('settings:subtitleStyle', style),
  setCombos: (combos) => ipcRenderer.invoke('settings:combos', combos),
  setKeys: (keys) => ipcRenderer.invoke('settings:keys', keys),
  setSleepWarning: (on) => ipcRenderer.invoke('settings:sleepWarning', on),
  setSteamTrailers: (on) => ipcRenderer.invoke('settings:steamTrailers', on),
  setVideoHdr: (on) => ipcRenderer.invoke('settings:videoHdr', on),
  hdrScreen: () => ipcRenderer.invoke('hdr:screen'),
  passthrough: { get: () => ipcRenderer.invoke('passthrough:get'), set: (on) => ipcRenderer.invoke('passthrough:set', on) },
  surround: { get: () => ipcRenderer.invoke('surround:get'), set: (on) => ipcRenderer.invoke('surround:set', on) },
  art: {
    progress: () => ipcRenderer.invoke('art:progress'),
    onProgress: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, progress: ArtProgress): void => callback(progress)
      ipcRenderer.on('art:progress', listener)
      return () => ipcRenderer.removeListener('art:progress', listener)
    },
    search: (id, query) => ipcRenderer.invoke('art:search', id, query),
    covers: (id, gameId) => ipcRenderer.invoke('art:covers', id, gameId),
    choose: (id, gameId, cover) => ipcRenderer.invoke('art:choose', id, gameId, cover),
    reset: (id) => ipcRenderer.invoke('art:reset', id),
    webSearch: (query) => ipcRenderer.invoke('art:webSearch', query),
    libretro: (id, query) => ipcRenderer.invoke('art:libretro', id, query),
    chooseWeb: (id, url, thumb) => ipcRenderer.invoke('art:chooseWeb', id, url, thumb)
  },
  media: {
    accounts: () => ipcRenderer.invoke('media:accounts'),
    discover: () => ipcRenderer.invoke('media:discover'),
    check: (address) => ipcRenderer.invoke('media:check', address),
    signIn: (server, user, password) => ipcRenderer.invoke('media:signIn', server, user, password),
    signOut: (key) => ipcRenderer.invoke('media:signOut', key),
    localFolders: () => ipcRenderer.invoke('media:localFolders'),
    addLocalFolder: (path) => ipcRenderer.invoke('media:addLocalFolder', path),
    removeLocalFolder: (path) => ipcRenderer.invoke('media:removeLocalFolder', path),
    rescanLocal: () => ipcRenderer.invoke('media:rescanLocal'),
    resume: () => ipcRenderer.invoke('media:resume'),
    lists: () => ipcRenderer.invoke('media:lists'),
    libraries: () => ipcRenderer.invoke('media:libraries'),
    catalog: () => ipcRenderer.invoke('media:catalog'),
    show: (source, seriesId) => ipcRenderer.invoke('media:show', source, seriesId),
    details: (source, id) => ipcRenderer.invoke('media:details', source, id),
    warmImages: (addresses) => ipcRenderer.send('media:warmImages', addresses),
    setFavorite: (source, id, on) => ipcRenderer.invoke('media:setFavorite', source, id, on),
    setWatched: (source, id, on) => ipcRenderer.invoke('media:setWatched', source, id, on),
    episodes: (source, seriesId, seasonId) => ipcRenderer.invoke('media:episodes', source, seriesId, seasonId),
    coverChoices: (source, id) => ipcRenderer.invoke('media:coverChoices', source, id),
    setCover: (source, id, pick) => ipcRenderer.invoke('media:setCover', source, id, pick),
    libraryPage: (library, sort, unwatched, start, limit) => ipcRenderer.invoke('media:libraryPage', library, sort, unwatched, start, limit),
    playback: (source, itemId, choice, codecs) => ipcRenderer.invoke('media:playback', source, itemId, choice, codecs),
    pauseExternal: () => ipcRenderer.invoke('media:pauseExternal'),
    playExternal: (source, itemId, fromStart) => ipcRenderer.invoke('media:playExternal', source, itemId, fromStart),
    report: (event, playback, positionSeconds, paused) => ipcRenderer.invoke('media:report', event, playback, positionSeconds, paused)
  },
  gamePlaylists: {
    list: () => ipcRenderer.invoke('gamePlaylists:list'),
    forTab: (tab) => ipcRenderer.invoke('gamePlaylists:forTab', tab),
    forGame: (id) => ipcRenderer.invoke('gamePlaylists:forGame', id),
    create: (name, showOn, gameId) => ipcRenderer.invoke('gamePlaylists:create', name, showOn, gameId),
    createFrom: (name, items, request) => ipcRenderer.invoke('gamePlaylists:createFrom', name, items, request),
    changeItems: (playlist, items, add) => ipcRenderer.invoke('gamePlaylists:changeItems', playlist, items, add),
    setFresh: (playlist, on) => ipcRenderer.invoke('gamePlaylists:setFresh', playlist, on),
    onChanged: (listener) => {
      const handler = (): void => listener()
      ipcRenderer.on('gamePlaylists:changed', handler)
      return () => ipcRenderer.removeListener('gamePlaylists:changed', handler)
    },
    setShowOn: (playlist, showOn) => ipcRenderer.invoke('gamePlaylists:showOn', playlist, showOn),
    toggle: (playlist, gameId) => ipcRenderer.invoke('gamePlaylists:toggle', playlist, gameId),
    rename: (playlist, name) => ipcRenderer.invoke('gamePlaylists:rename', playlist, name),
    move: (playlist, direction) => ipcRenderer.invoke('gamePlaylists:move', playlist, direction),
    order: (ids) => ipcRenderer.invoke('gamePlaylists:order', ids),
    setHomeStyle: (playlist, style) => ipcRenderer.invoke('gamePlaylists:homeStyle', playlist, style),
    delete: (playlist) => ipcRenderer.invoke('gamePlaylists:delete', playlist)
  },
  game: {
    options: (id) => ipcRenderer.invoke('game:options', id),
    steam: (id) => ipcRenderer.invoke('game:steam', id),
    openInSteam: (id, what) => ipcRenderer.invoke('game:openInSteam', id, what),
    install: (id) => ipcRenderer.invoke('game:install', id),
    setSteamSwitch: (id, on) => ipcRenderer.invoke('game:setSteamSwitch', id, on),
    app: (id) => ipcRenderer.invoke('app:details', id),
    updateApp: (id) => ipcRenderer.invoke('app:update', id),
    rename: (id, name) => ipcRenderer.invoke('game:rename', id, name),
    setEmulator: (id, emulator) => ipcRenderer.invoke('game:setEmulator', id, emulator),
    delete: (id) => ipcRenderer.invoke('game:delete', id)
  },
  setup: {
    status: () => ipcRenderer.invoke('setup:status'),
    install: (options) => ipcRenderer.invoke('setup:install', options),
    uninstall: () => ipcRenderer.invoke('setup:uninstall'),
    gamingMode: () => ipcRenderer.invoke('setup:gamingMode'),
    damage: () => ipcRenderer.invoke('setup:damage'),
    repair: (password) => ipcRenderer.invoke('setup:repair', password),
    dismissRepair: (key) => ipcRenderer.invoke('setup:dismissRepair', key),
    onProgress: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, line: string): void => callback(line)
      ipcRenderer.on('setup:progress', listener)
      return () => ipcRenderer.removeListener('setup:progress', listener)
    }
  },
  wifi: {
    status: () => ipcRenderer.invoke('wifi:status'),
    setEnabled: (on) => ipcRenderer.invoke('wifi:enabled', on),
    rescan: () => ipcRenderer.invoke('wifi:rescan'),
    connect: (ssid, password) => ipcRenderer.invoke('wifi:connect', ssid, password),
    forget: (ssid) => ipcRenderer.invoke('wifi:forget', ssid)
  },
  tv: {
    status: () => ipcRenderer.invoke('tv:status'),
    find: () => ipcRenderer.invoke('tv:find'),
    check: (address) => ipcRenderer.invoke('tv:check', address),
    add: (id) => ipcRenderer.invoke('tv:add', id),
    finish: (pin) => ipcRenderer.invoke('tv:finish', pin),
    set: (patch) => ipcRenderer.invoke('tv:set', patch),
    test: () => ipcRenderer.invoke('tv:test'),
    forget: () => ipcRenderer.invoke('tv:forget')
  },
  bluetooth: {
    status: () => ipcRenderer.invoke('bluetooth:status'),
    setPowered: (on) => ipcRenderer.invoke('bluetooth:power', on),
    find: () => ipcRenderer.invoke('bluetooth:find'),
    pair: (address) => ipcRenderer.invoke('bluetooth:pair', address),
    connect: (address) => ipcRenderer.invoke('bluetooth:connect', address),
    disconnect: (address) => ipcRenderer.invoke('bluetooth:disconnect', address),
    forget: (address) => ipcRenderer.invoke('bluetooth:forget', address)
  },
  googleDrive: {
    status: () => ipcRenderer.invoke('gdrive:status'),
    folders: () => ipcRenderer.invoke('gdrive:folders'),
    choose: (folder) => ipcRenderer.invoke('gdrive:choose', folder),
    syncNow: () => ipcRenderer.invoke('gdrive:syncNow')
  },
  googlePhotos: {
    status: () => ipcRenderer.invoke('gphotos:status'),
    signIn: () => ipcRenderer.invoke('gphotos:signIn'),
    signOut: () => ipcRenderer.invoke('gphotos:signOut'),
    pick: () => ipcRenderer.invoke('gphotos:pick'),
    cancel: () => ipcRenderer.invoke('gphotos:cancel'),
    clear: () => ipcRenderer.invoke('gphotos:clear'),
    onProgress: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, progress: GooglePhotosProgress): void => callback(progress)
      ipcRenderer.on('gphotos:progress', listener)
      return () => ipcRenderer.removeListener('gphotos:progress', listener)
    }
  },
  smartSearch: (heard, library, context) => ipcRenderer.invoke('search:smart', heard, library, context),
  toggleFavorite: (id) => ipcRenderer.invoke('favorite:toggle', id),
  removeFromRecents: (id) => ipcRenderer.invoke('recents:remove', id),
  onTrouble: (callback) => {
    const listener = (_event: unknown, trouble: Parameters<typeof callback>[0]): void => callback(trouble)
    ipcRenderer.on('launch:trouble', listener)
    return () => ipcRenderer.removeListener('launch:trouble', listener)
  },
  onClosing: (callback) => {
    const listener = (_event: unknown, state: { active: boolean; name?: string }): void => callback(state)
    ipcRenderer.on('closing', listener)
    return () => ipcRenderer.removeListener('closing', listener)
  },
  onFront: (callback) => {
    const listener = (_event: unknown, front: boolean): void => callback(front)
    ipcRenderer.on('front', listener)
    return () => ipcRenderer.removeListener('front', listener)
  },
  onSteamFocus: (callback) => {
    const listener = (_event: unknown, away: boolean): void => callback(away)
    ipcRenderer.on('steam-focus', listener)
    return () => ipcRenderer.removeListener('steam-focus', listener)
  },
  onCloseCombo: (callback) => {
    const listener = (): void => callback()
    ipcRenderer.on('hotkey:in-app', listener)
    return () => ipcRenderer.removeListener('hotkey:in-app', listener)
  },
  onArtUpdated: (callback) => {
    const listener = (): void => callback()
    ipcRenderer.on('art:updated', listener)
    return () => ipcRenderer.removeListener('art:updated', listener)
  },
  music: {
    places: () => ipcRenderer.invoke('music:places'),
    browse: (dir) => ipcRenderer.invoke('music:browse', dir),
    tags: (paths) => ipcRenderer.invoke('music:tags', paths),
    folders: (paths) => ipcRenderer.invoke('music:folders', paths),
    search: (query) => ipcRenderer.invoke('music:search', query),
    ask: (heard) => ipcRenderer.invoke('music:ask', heard),
    setOpen: (open) => ipcRenderer.send('music:open', open),
    albums: () => ipcRenderer.invoke('music:albums'),
    albumSongs: (id) => ipcRenderer.invoke('music:albumSongs', id),
    indexStatus: () => ipcRenderer.invoke('music:indexStatus'),
    favorites: () => ipcRenderer.invoke('music:favorites'),
    toggleSong: (path) => ipcRenderer.invoke('music:toggleSong', path),
    toggleAlbum: (id) => ipcRenderer.invoke('music:toggleAlbum', id),
    tabOptions: () => ipcRenderer.invoke('music:tabOptions'),
    setTabOption: (key, on) => ipcRenderer.invoke('music:setTabOption', key, on),
    setHidden: (id, hidden) => ipcRenderer.invoke('music:setHidden', id, hidden),
    artistPhotos: (names) => ipcRenderer.invoke('music:artistPhotos', names),
    onArtistPhoto: (callback) => {
      const listener = (_event: unknown, name: string, url: string): void => callback(name, url)
      ipcRenderer.on('music:artist-photo', listener)
      return () => void ipcRenderer.removeListener('music:artist-photo', listener)
    },
    claudeReady: () => ipcRenderer.invoke('music:claudeReady'),
    songs: (paths) => ipcRenderer.invoke('music:songs', paths),
    loudness: (path) => ipcRenderer.invoke('music:loudness', path),
    groove: (path) => ipcRenderer.invoke('music:groove', path),
    sources: () => ipcRenderer.invoke('music:sources'),
    includePlace: (path, on) => ipcRenderer.invoke('music:includePlace', path, on),
    copyMusic: (path) => ipcRenderer.invoke('music:copy', path),
    rescan: () => ipcRenderer.invoke('music:rescan'),
    shares: {
      list: () => ipcRenderer.invoke('shares:list'),
      find: (signIn) => ipcRenderer.invoke('shares:find', signIn),
      add: (signIn) => ipcRenderer.invoke('shares:add', signIn),
      remove: (name) => ipcRenderer.invoke('shares:remove', name)
    },
    phone: (on) => ipcRenderer.send('music:phone', on),
    onPhone: (callback) => {
      const listener = (_event: unknown, state: Parameters<typeof callback>[0]): void => callback(state)
      ipcRenderer.on('music:phone', listener)
      return () => void ipcRenderer.removeListener('music:phone', listener)
    },
    playlists: () => ipcRenderer.invoke('music:playlists'),
    createPlaylist: (name, paths, source) => ipcRenderer.invoke('music:createPlaylist', name, paths, source),
    addToPlaylist: (id, paths) => ipcRenderer.invoke('music:addToPlaylist', id, paths),
    removeFromPlaylist: (id, path) => ipcRenderer.invoke('music:removeFromPlaylist', id, path),
    moveInPlaylist: (id, from, to) => ipcRenderer.invoke('music:moveInPlaylist', id, from, to),
    changePlaylist: (id, change) => ipcRenderer.invoke('music:changePlaylist', id, change),
    deletePlaylist: (id) => ipcRenderer.invoke('music:deletePlaylist', id),
    exportPlaylist: (id) => ipcRenderer.invoke('music:exportPlaylist', id),
    freshenPlaylist: (id, now) => ipcRenderer.invoke('music:freshenPlaylist', id, now),
    toggleDislike: (path) => ipcRenderer.invoke('music:toggleDislike', path),
    disliked: () => ipcRenderer.invoke('music:disliked'),
    radio: (path) => ipcRenderer.invoke('music:radio', path),
    onIndex: (callback) => {
      const listener = (_event: unknown, status: MusicIndexStatus): void => callback(status)
      ipcRenderer.on('music:index', listener)
      return () => void ipcRenderer.removeListener('music:index', listener)
    }
  },
  spotlight: (id) => ipcRenderer.invoke('spotlight:details', id),
  onSpotlightChanged: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, id: string): void => callback(id)
    ipcRenderer.on('spotlight:changed', listener)
    return () => ipcRenderer.removeListener('spotlight:changed', listener)
  },
  scraper: {
    status: () => ipcRenderer.invoke('scraper:status'),
    onStatus: (callback) => {
      const listener = (_event: unknown, status: ScraperStatus): void => callback(status)
      ipcRenderer.on('scraper:status', listener)
      return () => void ipcRenderer.removeListener('scraper:status', listener)
    },
    signIn: (user, password) => ipcRenderer.invoke('scraper:signIn', user, password),
    signOut: () => ipcRenderer.invoke('scraper:signOut'),
    refresh: () => ipcRenderer.invoke('scraper:refresh'),
    setAuto: (on) => ipcRenderer.invoke('scraper:setAuto', on),
    setOn: (on, tab) => ipcRenderer.invoke('scraper:setOn', on, tab),
    setOptions: (change) => ipcRenderer.invoke('scraper:setOptions', change),
    plan: (tab) => ipcRenderer.invoke('scraper:plan', tab),
    storage: (tab) => ipcRenderer.invoke('scraper:storage', tab),
    remove: (kinds, where) => ipcRenderer.invoke('scraper:remove', kinds, where),
    shrink: (where) => ipcRenderer.invoke('scraper:shrink', where),
    getAgain: (kinds, where, run) => ipcRenderer.invoke('scraper:getAgain', kinds, where, run),
    match: (id) => ipcRenderer.invoke('scraper:match', id),
    matches: (id, query) => ipcRenderer.invoke('scraper:matches', id, query),
    choose: (id, match) => ipcRenderer.invoke('scraper:choose', id, match)
  },
  esdeAvailable: () => ipcRenderer.invoke('esde:available'),
  clipsAvailable: () => ipcRenderer.invoke('clips:available'),
  consoles: {
    status: () => ipcRenderer.invoke('consoles:status'),
    setRoot: (dir) => ipcRenderer.invoke('consoles:setRoot', dir)
  },
  tabSections: {
    get: (tab) => ipcRenderer.invoke('tabSections:get', tab),
    set: (tab, sections) => ipcRenderer.invoke('tabSections:set', tab, sections)
  },
  terminal: {
    open: (cols, rows) => ipcRenderer.invoke('terminal:open', cols, rows),
    input: (data) => ipcRenderer.send('terminal:input', data),
    resize: (cols, rows) => ipcRenderer.send('terminal:resize', cols, rows),
    end: () => ipcRenderer.send('terminal:end'),
    onData: (callback) => {
      const listener = (_event: unknown, text: string): void => callback(text)
      ipcRenderer.on('terminal:data', listener)
      return () => ipcRenderer.removeListener('terminal:data', listener)
    },
    onExit: (callback) => {
      const listener = (_event: unknown, code: number): void => callback(code)
      ipcRenderer.on('terminal:exit', listener)
      return () => ipcRenderer.removeListener('terminal:exit', listener)
    }
  },
  browser: {
    recent: () => ipcRenderer.invoke('browser:recent'),
    visit: (visit) => ipcRenderer.invoke('browser:visit', visit),
    forget: () => ipcRenderer.invoke('browser:forget')
  },
  translator: {
    status: () => ipcRenderer.invoke('translator:status'),
    setOpen: (open) => ipcRenderer.send('translator:open', open),
    installVoice: () => ipcRenderer.invoke('translator:installVoice'),
    translate: (text, from) => ipcRenderer.invoke('translator:translate', text, from),
    say: (text, language) => ipcRenderer.invoke('translator:say', text, language),
    quiet: () => ipcRenderer.send('translator:quiet'),
    reset: () => ipcRenderer.send('translator:reset'),
    saveSettings: (changes) => ipcRenderer.invoke('translator:settings', changes),
    onEvent: (callback) => {
      const listener = (_event: unknown, event: TranslatorEvent): void => callback(event)
      ipcRenderer.on('translator:event', listener)
      return () => ipcRenderer.removeListener('translator:event', listener)
    },
    onTalk: (callback) => {
      const listener = (): void => callback()
      ipcRenderer.on('translator:talk', listener)
      return () => ipcRenderer.removeListener('translator:talk', listener)
    }
  },
  claude: {
    status: () => ipcRenderer.invoke('claude:status'),
    setOpen: (open) => ipcRenderer.send('claude:open', open),
    send: (text, here) => ipcRenderer.invoke('claude:send', text, here),
    interrupt: () => ipcRenderer.send('claude:interrupt'),
    swapInDraft: (id, index) => ipcRenderer.invoke('claude:swapInDraft', id, index),
    saveDraft: (id, keep, places) => ipcRenderer.invoke('claude:saveDraft', id, keep, places),
    discardDraft: (id) => ipcRenderer.invoke('claude:discardDraft', id),
    applyChange: (id) => ipcRenderer.invoke('claude:applyChange', id),
    checkup: (id, page) => ipcRenderer.send('claude:checkup', id, page),
    keepChange: (id) => ipcRenderer.invoke('claude:keepChange', id),
    undoChange: (id) => ipcRenderer.invoke('claude:undoChange', id),
    reset: () => ipcRenderer.send('claude:reset'),
    answer: (id, allow) => ipcRenderer.send('claude:answer', id, allow),
    quiet: () => ipcRenderer.send('claude:quiet'),
    setSpeak: (on) => ipcRenderer.invoke('claude:speak', on),
    setLibrary: (on) => ipcRenderer.invoke('claude:library', on),
    assistant: () => ipcRenderer.invoke('claude:assistant'),
    localFind: () => ipcRenderer.invoke('claude:localFind'),
    localAt: (address) => ipcRenderer.invoke('claude:localAt', address),
    localPick: (url, model) => ipcRenderer.invoke('claude:localPick', url, model),
    localSetup: () => ipcRenderer.invoke('claude:localSetup'),
    localInstall: (model) => ipcRenderer.invoke('claude:localInstall', model),
    localCancel: () => ipcRenderer.send('claude:localCancel'),
    localRemove: (model) => ipcRenderer.invoke('claude:localRemove', model),
    setOff: (off) => ipcRenderer.invoke('claude:setOff', off),
    setAssistant: (assistant) => ipcRenderer.invoke('claude:setAssistant', assistant),
    setLook: (changes) => ipcRenderer.invoke('claude:look', changes),
    onEvent: (callback) => {
      const listener = (_event: unknown, event: ClaudeEvent): void => callback(event)
      ipcRenderer.on('claude:event', listener)
      return () => ipcRenderer.removeListener('claude:event', listener)
    },
    onSpeaking: (callback) => {
      const listener = (_event: unknown, speaking: boolean): void => callback(speaking)
      ipcRenderer.on('claude:speaking', listener)
      return () => ipcRenderer.removeListener('claude:speaking', listener)
    },
    onSaying: (callback) => {
      const listener = (_event: unknown, line: SpokenLine): void => callback(line)
      ipcRenderer.on('claude:saying', listener)
      return () => ipcRenderer.removeListener('claude:saying', listener)
    },
    onTalk: (callback) => {
      const listener = (): void => callback()
      ipcRenderer.on('claude:talk', listener)
      return () => ipcRenderer.removeListener('claude:talk', listener)
    },
    signIn: () => ipcRenderer.send('claude:signIn'),
    cancelSignIn: () => ipcRenderer.send('claude:cancelSignIn'),
    onLogin: (callback) => {
      const listener = (_event: unknown, state: ClaudeLoginState): void => callback(state)
      ipcRenderer.on('claude:login', listener)
      return () => ipcRenderer.removeListener('claude:login', listener)
    }
  },
  startVoice: (purpose, options) => ipcRenderer.send('voice:start', purpose ?? 'search', options ?? {}),
  stopVoice: () => ipcRenderer.send('voice:stop'),
  finishVoice: () => ipcRenderer.send('voice:finish'),
  clearVoice: () => ipcRenderer.send('voice:clear'),
  makeBugReport: (input) => ipcRenderer.invoke('bugReport:make', input),
  closeBugReport: () => ipcRenderer.send('bugReport:close'),
  captureForReport: () => ipcRenderer.invoke('bugReport:capture'),
  setVoiceHints: (titles) => ipcRenderer.send('voice:hints', titles),
  onVoice: (callback) => {
    const listener = (_event: unknown, state: VoiceState, purpose: VoicePurpose): void => callback(state, purpose)
    ipcRenderer.on('voice', listener)
    return () => ipcRenderer.removeListener('voice', listener)
  },
  onVoiceLevel: (callback) => {
    const listener = (_event: unknown, level: number, speech: boolean): void => callback(level, speech)
    ipcRenderer.on('voice:level', listener)
    return () => ipcRenderer.removeListener('voice:level', listener)
  },
  onMenuHeld: (callback) => {
    const listener = (): void => callback()
    ipcRenderer.on('menu:held', listener)
    return () => ipcRenderer.removeListener('menu:held', listener)
  },
  logInput: (line) => ipcRenderer.send('input:log', line)
}

contextBridge.exposeInMainWorld('steamtv', api)
