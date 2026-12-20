// The living TownLink Feed: posts from feed-pool.json drop in as the town clock runs,
// replies trickle in under them, and tapping a post glides the camera to its author.
// Read-only: nothing is written back to the data files.
import feed from './data/feed-pool.json'
import { makeAvatar } from './hud/avatar.js'
import { icons } from './hud/icons.js'
import { showPanel } from './hud/motion.js'
import { toast } from './hud/toast.js'

const SEED_POSTS = 5 // already posted when you arrive
const MAX_SHOWN = 30
const NEW_POST_MINUTES = [70, 130] // town minutes between new posts (doubled overnight)
const REPLY_MINUTES = [12, 28] // town minutes between replies under a fresh post

const between = ([low, high]) => low + Math.random() * (high - low)
const pad = (value) => String(value).padStart(2, '0')

function clockLabel(totalMinutes) {
  const minutes = ((Math.round(totalMinutes) % 1440) + 1440) % 1440
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

function agoLabel(minutes) {
  if (minutes < 2) return 'just now'
  if (minutes < 60) return `${Math.round(minutes)}m`
  return `${Math.round(minutes / 60)}h`
}

export function createFeedPanel({ toggle, panel, residents, world }) {
  const list = panel.querySelector('#feed-list')
  const close = panel.querySelector('#feed-close')
  const badge = toggle.querySelector('.badge')
  const byId = new Map(residents.map((resident) => [resident.id, resident]))
  const who = (id) => byId.get(id) ?? { id, name: id === 'nova-kandy' ? 'Nova Kandy' : id, color: 0xecc472 }

  const pool = feed.posts.slice()
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  let next = 0
  const shown = [] // newest first: { post, at, replies, nextReplyAt, fresh }
  let now = null // town minutes since arrival, counting across days
  let lastMinuteOfDay = null
  let nextPostAt = 0
  let unseen = 0
  let dirty = true
  let lastPaintMinute = -99

  function take() {
    const post = pool[next % pool.length]
    next += 1
    return post
  }

  function seed(startMinutes) {
    for (let i = 0; i < SEED_POSTS; i += 1) {
      const post = take()
      const at = startMinutes - (SEED_POSTS - i) * between([25, 55])
      shown.unshift({ post, at, replies: post.comments?.length ?? 0, nextReplyAt: Infinity, fresh: false })
    }
    nextPostAt = startMinutes + between([20, 40])
  }

  function drop() {
    const post = take()
    shown.unshift({
      post,
      at: now,
      replies: 0,
      nextReplyAt: now + between(REPLY_MINUTES),
      fresh: true,
    })
    if (shown.length > MAX_SHOWN) shown.length = MAX_SHOWN
    const overnight = lastMinuteOfDay < 6 * 60
    nextPostAt = now + between(NEW_POST_MINUTES) * (overnight ? 2 : 1)
    dirty = true
    if (panel.hidden) {
      unseen += 1
      paintBadge(true)
      const author = who(post.author)
      toast({
        text: `${author.name} posted on TownLink`,
        avatar: makeAvatar(author, 'sm'),
        onClick: () => open(true),
      })
    }
  }

  function paintBadge(bump = false) {
    if (!badge) return
    badge.hidden = unseen === 0
    badge.textContent = unseen > 9 ? '9+' : String(unseen)
    toggle.setAttribute('aria-label', unseen ? `Feed, ${unseen} new` : 'Feed')
    if (bump) {
      badge.classList.remove('bump')
      void badge.offsetWidth
      badge.classList.add('bump')
    }
  }

  function focusOn(id) {
    const person = who(id)
    if (world.focus(id, person.name) && window.matchMedia('(max-width: 640px)').matches) open(false)
  }

  function line(className, author, text, at) {
    const person = who(author)
    const row = document.createElement('button')
    row.type = 'button'
    row.className = className
    row.dataset.author = author
    row.title = `Look at ${person.name} in town`
    row.append(makeAvatar(person, className === 'feed-post' ? 'md' : 'sm'))
    const body = document.createElement('span')
    body.className = 'feed-body'
    const head = document.createElement('span')
    head.className = 'feed-head'
    const name = document.createElement('strong')
    name.textContent = person.name
    head.append(name)
    if (at !== undefined) {
      const time = document.createElement('time')
      time.textContent = `${clockLabel(at)} · ${agoLabel(now - at)}`
      head.append(time)
    }
    const copy = document.createElement('span')
    copy.className = 'feed-text'
    copy.textContent = text
    body.append(head, copy)
    row.append(body)
    return row
  }

  function render() {
    list.replaceChildren(
      ...shown.map((entry) => {
        const item = document.createElement('li')
        if (entry.fresh) item.className = 'fresh'
        item.append(line('feed-post', entry.post.author, entry.post.text, entry.at))
        const replies = (entry.post.comments ?? []).slice(0, entry.replies)
        if (replies.length) {
          const thread = document.createElement('div')
          thread.className = 'feed-replies'
          for (const reply of replies) thread.append(line('feed-reply', reply.author, reply.text))
          item.append(thread)
        }
        if (entry.replies < (entry.post.comments?.length ?? 0)) {
          const typing = document.createElement('p')
          typing.className = 'feed-typing'
          typing.innerHTML = '<i></i><i></i><i></i>'
          typing.setAttribute('aria-label', 'Someone is replying')
          item.append(typing)
        }
        return item
      }),
    )
    for (const entry of shown) entry.fresh = false
    dirty = false
    lastPaintMinute = now
  }

  // Called every frame with the cycle info from cycle.update().
  function tick(info) {
    const minuteOfDay = info.hour * 60
    if (now === null) {
      now = minuteOfDay
      lastMinuteOfDay = minuteOfDay
      seed(now)
      return
    }
    let delta = minuteOfDay - lastMinuteOfDay
    if (delta < -720) delta += 1440
    if (delta < 0 || delta > 240) delta = 0 // time was set by a test hook: don't flood the feed
    lastMinuteOfDay = minuteOfDay
    now += delta
    if (now >= nextPostAt) drop()
    for (const entry of shown) {
      if (now >= entry.nextReplyAt) {
        entry.replies += 1
        entry.nextReplyAt =
          entry.replies < (entry.post.comments?.length ?? 0) ? now + between(REPLY_MINUTES) : Infinity
        dirty = true
      }
    }
    if (!panel.hidden && (dirty || now - lastPaintMinute >= 10)) render()
  }

  function open(show = panel.hidden) {
    showPanel(panel, show)
    toggle.setAttribute('aria-expanded', String(show))
    if (show) {
      if (now !== null) render()
      unseen = 0
      paintBadge()
    }
  }

  list.addEventListener('click', (event) => {
    const row = event.target.closest('button[data-author]')
    if (row) focusOn(row.dataset.author)
  })
  close.innerHTML = icons.close
  toggle.addEventListener('click', () => open())
  close.addEventListener('click', () => open(false))
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return
    const key = event.key.toLowerCase()
    if (key === 'f') open()
    if (key === 'escape' && !panel.hidden) open(false)
  })

  return { open, tick }
}
