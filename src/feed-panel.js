// Read-only TownLink Feed for the web preview: posts and replies from feed-pool.json.
import feed from './data/feed-pool.json'

export function createFeedPanel({ toggle, panel, residents }) {
  const list = panel.querySelector('#feed-list')
  const close = panel.querySelector('#feed-close')
  const names = new Map(residents.map((resident) => [resident.id, resident.name]))
  const nameOf = (id) => names.get(id) ?? id
  let built = false

  function line(className, author, text) {
    const row = document.createElement('p')
    row.className = className
    const who = document.createElement('strong')
    who.textContent = nameOf(author)
    row.append(who, ` ${text}`)
    return row
  }

  function build() {
    list.replaceChildren(
      ...feed.posts.map((post) => {
        const item = document.createElement('li')
        item.append(line('feed-post', post.author, post.text))
        for (const reply of post.comments ?? []) item.append(line('feed-reply', reply.author, reply.text))
        return item
      }),
    )
    built = true
  }

  function open(show = panel.hidden) {
    panel.hidden = !show
    toggle.setAttribute('aria-expanded', String(show))
    if (show && !built) build()
  }

  toggle.addEventListener('click', () => open())
  close.addEventListener('click', () => open(false))
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return
    const key = event.key.toLowerCase()
    if (key === 'f') open()
    if (key === 'escape' && !panel.hidden) open(false)
  })

  return { open }
}
