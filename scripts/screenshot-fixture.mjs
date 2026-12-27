// Runs only in the isolated capture browser, never in the shipped application.
// Every path, name and byte of preview content is fictional; no disk access.
export function installScreenshotFixture(language, theme) {
  const en = language === 'en'
  const home = 'C:\\Users\\demo'
  const folder = `${home}\\${en ? 'Projects' : 'Projetos'}`
  const names = en
    ? ['Project Aurora', 'Orbit Studio', 'References', 'demo-ideas.md', 'aurora-guide.pdf', 'demo-cover.png', 'demo-soundtrack.mp3']
    : ['Projeto Aurora', 'Estúdio Órbita', 'Referências', 'ideias-demo.md', 'guia-aurora.pdf', 'capa-demo.png', 'trilha-demo.mp3']
  const entries = names.map((name, index) => ({
    name,
    path: `${folder}\\${name}`,
    kind: index < 3 ? 'directory' : 'file',
    size: [0, 0, 0, 4096, 1887436, 2516582, 6396313][index],
    modified: Date.UTC(2026, 10, 18, 15, 42) / 1000,
    accessed: null,
    hidden: false
  }))
  localStorage.clear()
  const workspace = 'demo-space-work'
  localStorage.setItem('cosmarium-spaces', JSON.stringify({
    state: {
      spaces: [
        {
          id: workspace,
          name: en ? 'Work' : 'Trabalho',
          icon: 'briefcase',
          color: '#9b7cff',
          path: folder,
          pins: [
            { path: folder, name: en ? 'Projects' : 'Projetos', kind: 'directory' },
            { path: `${folder}\\${names[2]}`, name: names[2], kind: 'directory' }
          ]
        },
        {
          id: 'demo-space-personal',
          name: en ? 'Personal' : 'Pessoal',
          icon: 'heart',
          color: '#5ac8a8',
          path: home,
          pins: []
        }
      ],
      activeId: workspace
    },
    version: 0
  }))
  const tags = en
    ? [
        { id: 'demo-tag-design', name: 'Design', color: '#f08a6b', emoji: '', icon: 'palette' },
        { id: 'demo-tag-docs', name: 'Docs', color: '#6bb0f0', emoji: '', icon: 'note' },
        { id: 'demo-tag-audio', name: 'Audio', color: '#5ac8a8', emoji: '', icon: 'music' }
      ]
    : [
        { id: 'demo-tag-design', name: 'Design', color: '#f08a6b', emoji: '', icon: 'palette' },
        { id: 'demo-tag-docs', name: 'Documentos', color: '#6bb0f0', emoji: '', icon: 'note' },
        { id: 'demo-tag-audio', name: 'Áudio', color: '#5ac8a8', emoji: '', icon: 'music' }
      ]
  localStorage.setItem('cosmarium-tags', JSON.stringify(tags))
  localStorage.setItem('cosmarium-tagged-paths', JSON.stringify({
    [entries[5].path]: ['demo-tag-design'],
    [entries[4].path]: ['demo-tag-docs'],
    [entries[3].path]: ['demo-tag-docs'],
    [entries[6].path]: ['demo-tag-audio']
  }))
  localStorage.setItem('cosmarium-tag-sections', JSON.stringify([
    {
      id: 'demo-section-aurora',
      name: en ? 'Aurora release' : 'Lançamento Aurora',
      tagIds: ['demo-tag-design', 'demo-tag-docs'],
      paths: [entries[0].path]
    },
    {
      id: 'demo-section-audio',
      name: en ? 'Soundtrack' : 'Trilha sonora',
      tagIds: ['demo-tag-audio'],
      paths: [],
      spaceId: workspace
    }
  ]))
  const preferences = {
    theme, language, material: 'solid', 'file-view': 'list', 'details-pane': 'true',
    'show-recent': 'false', 'remember-last-location': 'true'
  }
  for (const [key, value] of Object.entries(preferences)) localStorage.setItem(`cosmarium-${key}`, value)
  const tabs = [home, folder].map((path, index) => ({
    id: `demo-${index}`, title: index ? (en ? 'Projects' : 'Projetos') : (en ? 'Home' : 'Início'),
    path, history: [path], historyIndex: 0
  }))
  localStorage.setItem('cosmarium-explorer-tabs', JSON.stringify({
    state: { tabs, activeTabId: 'demo-1', closedTabs: [] }, version: 0
  }))
  let callbackId = 0
  window.__TAURI_INTERNALS__ = {
    metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } },
    transformCallback: () => ++callbackId,
    unregisterCallback: () => {},
    invoke: async (command, args = {}) => {
      switch (command) {
        case 'get_locations': return {
          home, desktop: `${home}\\Desktop`, downloads: `${home}\\Downloads`,
          documents: `${home}\\Documents`, pictures: `${home}\\Pictures`,
          music: `${home}\\Music`, videos: `${home}\\Videos`, trash: 'trash://'
        }
        case 'get_volumes': return [{
          name: en ? 'Demo disk' : 'Disco de exemplo', mount_point: 'C:\\',
          total_space: 512 * 1024 ** 3, available_space: 320 * 1024 ** 3
        }]
        case 'list_directory': return entries
        case 'take_startup_path': return null
        case 'trash_count': return 0
        case 'recent_entries': return []
        case 'get_folder_sizes': return Object.fromEntries((args.paths ?? []).map(path => [
          path, { size: 24 * 1024 ** 2, files: 8, dirs: 2, truncated: false }
        ]))
        case 'get_folder_stats': return { size: 24 * 1024 ** 2, files: 8, dirs: 2, truncated: false }
        case 'read_text_preview': return { text: '', truncated: false, isText: false, size: 0 }
        case 'watch_directory':
        case 'unwatch_directory': return null
        case 'plugin:event|listen': return ++callbackId
        case 'plugin:event|unlisten': return null
        case 'plugin:window|is_maximized':
        case 'plugin:window|is_fullscreen': return false
        default: throw new Error(`Screenshot fixture blocks native command: ${command}`)
      }
    }
  }
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} }
}
