'use client'
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { useLanguage } from '@/i18n/LanguageProvider'
import { LANG_COOKIE } from '@/i18n'
import content from '@/content/rights-card.json'

const RED = '#B91C1C'
const ACILEP_URL = 'https://www.acilep.org'
const HOTLINE = '(510) 241-4011'
const HOTLINE_TEL = 'tel:+15102414011'
const LEGAL_TEL = 'tel:+15104371554'
const LEGAL_NUMBER = '(510) 437-1554'

// Auto-fit bounds for the card text, in px
const MIN_FONT = 13
const MAX_FONT = 44

// The app's language from the cookie. When the page is served offline from the
// service worker's copy, the server-rendered language may be out of date.
const noSubscribe = () => () => {}
function cookieLang() {
  return new RegExp(`(^|; )${LANG_COOKIE}=(en|es)(;|$)`).exec(document.cookie)?.[2] ?? null
}

// Card text marks bold as **text** and italics as *text*
function parseRuns(line) {
  return line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map(part => {
    if (part.startsWith('**')) return { text: part.slice(2, -2), bold: true }
    if (part.startsWith('*') && part.length > 1) return { text: part.slice(1, -1), italic: true }
    return { text: part }
  })
}

function RichLine({ line }) {
  return parseRuns(line).map((run, i) => {
    if (run.bold) return <strong key={i} className="font-extrabold">{run.text}</strong>
    if (run.italic) return <em key={i}>{run.text}</em>
    return <span key={i}>{run.text}</span>
  })
}

// Card text block. Bullet lines get a hanging indent.
function CardText({ lines, lang, fitRef }) {
  return (
    <div ref={fitRef} lang={lang} className="my-auto w-full leading-[1.25]">
      {lines.map(line => (
        <p
          key={line}
          className="mt-[0.45em] first:mt-0"
          style={line.startsWith('• ') ? { paddingLeft: '0.7em', textIndent: '-0.7em' } : undefined}
        >
          <RichLine line={line} />
        </p>
      ))}
    </div>
  )
}

// Largest font size (whole px) at which the text fits its box without scrolling.
// Sets the size on the element directly; data-fit-size records it.
function useAutoFit(deps) {
  const boxRef = useRef(null)
  const textRef = useRef(null)
  useLayoutEffect(() => {
    const box = boxRef.current
    const text = textRef.current
    if (!box || !text) return
    function fit() {
      const style = getComputedStyle(box)
      const available = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      let lo = MIN_FONT
      let hi = MAX_FONT
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2)
        text.style.fontSize = `${mid}px`
        if (text.scrollHeight <= available) lo = mid
        else hi = mid - 1
      }
      text.style.fontSize = `${lo}px`
      text.dataset.fitSize = String(lo)
      text.dataset.fits = String(text.scrollHeight <= available)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    document.fonts?.ready.then(fit)
    return () => observer.disconnect()
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return [boxRef, textRef]
}

// --- Save to Photos: both sides drawn on one tall PNG, all in the browser ---

function fontFor(run, size, family) {
  return `${run.italic ? 'italic ' : ''}${run.bold ? 800 : 400} ${size}px ${family}`
}

// Wraps styled runs to maxWidth. Returns lines of positioned pieces.
function layoutRich(ctx, line, size, family, maxWidth) {
  const runs = parseRuns(line)
  ctx.font = fontFor({}, size, family)
  const indent = line.startsWith('• ') ? ctx.measureText('• ').width : 0
  const lines = [[]]
  let x = 0
  for (const run of runs) {
    const font = fontFor(run, size, family)
    ctx.font = font
    for (const token of run.text.split(/(\s+)/).filter(Boolean)) {
      const isSpace = /^\s+$/.test(token)
      const width = ctx.measureText(token).width
      const current = lines[lines.length - 1]
      if (isSpace) {
        if (current.length) x += width
        continue
      }
      if (current.length && x + width > maxWidth) {
        lines.push([])
        x = indent
      }
      lines[lines.length - 1].push({ text: token, font, x })
      x += width
    }
  }
  return lines
}

async function renderCardPng({ back, front, labels, family }) {
  // Canvas only uses faces that are already loaded: the side not on screen may
  // not have needed the italic or bold yet
  await Promise.all(['400', '800', 'italic 400'].map(face => document.fonts.load(`${face} 40px ${family}`)))
  const width = 1080
  const pad = 80
  const inner = width - pad * 2
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  // First pass: lay everything out as draw operations, to learn the height
  const ops = []
  let y = pad
  const addText = (text, size, { bold = false, alpha = 1 } = {}) => {
    ops.push({ kind: 'text', text, font: fontFor({ bold }, size, family), x: pad, y, alpha })
    y += Math.round(size * 1.35)
  }
  const addRich = (lines, size, gap) => {
    const lineHeight = Math.round(size * 1.3)
    lines.forEach((line, i) => {
      if (i > 0) y += gap
      for (const pieces of layoutRich(ctx, line, size, family, inner)) {
        for (const p of pieces) ops.push({ kind: 'text', text: p.text, font: p.font, x: pad + p.x, y, alpha: 1 })
        y += lineHeight
      }
    })
  }

  addText(labels.imageAgentLabel, 28, { bold: true, alpha: 0.85 })
  y += 20
  addRich(back, 44, 22)
  y += 56
  ops.push({ kind: 'divider', y })
  y += 56
  addText(labels.imageRightsLabel, 28, { bold: true, alpha: 0.85 })
  y += 20
  addRich(front, 40, 18)
  y += 32
  addText(`${labels.hotlineLabel} ${HOTLINE} WWW.ACILEP.ORG`, 34, { bold: true })
  y += 64
  addText(`${labels.creditPrefix}acilep.org`, 28, { alpha: 0.9 })
  addText(labels.disclaimer, 28, { alpha: 0.9 })
  const height = y + pad

  canvas.width = width
  canvas.height = height
  ctx.fillStyle = RED
  ctx.fillRect(0, 0, width, height)
  ctx.textBaseline = 'top'
  for (const op of ops) {
    if (op.kind === 'divider') {
      ctx.save()
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'
      ctx.lineWidth = 3
      ctx.setLineDash([18, 14])
      ctx.beginPath()
      ctx.moveTo(pad, op.y)
      ctx.lineTo(width - pad, op.y)
      ctx.stroke()
      ctx.restore()
      continue
    }
    ctx.globalAlpha = op.alpha
    ctx.fillStyle = '#FFFFFF'
    ctx.font = op.font
    ctx.fillText(op.text, op.x, op.y)
  }
  ctx.globalAlpha = 1

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('toBlob failed'))), 'image/png')
  })
}

// Opens the share sheet where it can take files (on phones: "Save Image"),
// otherwise downloads the file.
async function saveImage(blob, name) {
  const file = new File([blob], name, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
    } catch (error) {
      if (error?.name !== 'AbortError') throw error   // closing the sheet isn't an error
    }
    return
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// --- Page ---

function Segmented({ label, options, value, onChange, className = '' }) {
  return (
    <div role="group" aria-label={label} className={`flex rounded-full border-2 border-white p-0.5 ${className}`}>
      {options.map(([key, text, optionLang]) => (
        <button
          key={key}
          type="button"
          lang={optionLang}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`flex-1 min-w-12 h-9 px-3 rounded-full text-[15px] font-bold whitespace-nowrap ${value === key ? 'bg-white' : 'text-white'}`}
          style={value === key ? { color: RED } : undefined}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

function TelLink({ href, label, number }) {
  return (
    <a href={href} className="min-h-12 px-3 py-1 flex flex-col items-center justify-center text-center leading-tight">
      <span className="text-xs text-white/90">{label}</span>
      <span className="text-[15px] font-bold">{number}</span>
    </a>
  )
}

export default function RightsCard({ fontClassName = '' }) {
  const router = useRouter()
  const { lang: contextLang } = useLanguage()
  const appLang = useSyncExternalStore(noSubscribe, cookieLang, () => null) ?? contextLang
  const [chosenLang, setChosenLang] = useState(null)   // this page's toggle; doesn't change the app's language
  const lang = chosenLang ?? appLang
  const c = content[lang] ?? content.en
  const [side, setSide] = useState('agent')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)

  const isAgent = side === 'agent'
  const [fitBoxRef, fitTextRef] = useAutoFit([side, lang])

  function close() {
    const fromHelp = new URLSearchParams(window.location.search).get('from') === 'help'
    router.push(fromHelp ? '/?tab=help' : '/')
  }

  async function save() {
    setSaving(true)
    setSaveError(false)
    try {
      const family = getComputedStyle(fitTextRef.current).fontFamily
      const blob = await renderCardPng({ back: content.back, front: c.front, labels: c, family })
      await saveImage(blob, `rights-card-${lang}.png`)
    } catch (error) {
      console.log(error)
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className={`fixed inset-0 z-50 text-white ${fontClassName}`} style={{ backgroundColor: RED }}>
      <div className="h-full max-w-[480px] mx-auto flex flex-col pt-[env(safe-area-inset-top)]">
        <div lang={lang} className="flex items-center justify-between gap-2 px-2 pt-1">
          <button type="button" onClick={close} aria-label={c.close} className="w-11 h-11 flex items-center justify-center rounded-full active:bg-white/15">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <Segmented
            label={c.languageGroup}
            options={[['en', 'EN', 'en'], ['es', 'ES', 'es']]}
            value={lang}
            onChange={key => { setChosenLang(key); setSaveError(false) }}
            className="mr-2"
          />
        </div>

        <Segmented
          label={c.sideGroup}
          options={[['agent', c.sideAgent, lang], ['rights', c.sideRights, lang]]}
          value={side}
          onChange={setSide}
          className="mx-4 mt-1"
        />

        {isAgent && <p lang={lang} className="px-5 mt-2 text-sm leading-tight font-semibold text-white/90">{c.agentLabel}</p>}

        {/* The card text fills whatever height is left, at the largest size that fits */}
        <div ref={fitBoxRef} className="flex-1 min-h-0 overflow-y-auto px-5 py-1.5 flex flex-col">
          <CardText lines={isAgent ? content.back : c.front} lang={isAgent ? 'en' : lang} fitRef={fitTextRef} />
        </div>

        <div lang={lang} className="px-5 pb-2">
          {!isAgent && (
            <p className="text-[15px] leading-tight font-bold">
              {c.hotlineLabel}{' '}
              <a href={HOTLINE_TEL} className="underline underline-offset-2">{HOTLINE}</a>{' '}
              <a href={ACILEP_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                WWW.ACILEP.ORG<span className="sr-only">{' '}{c.newTab}</span>
              </a>
            </p>
          )}
          <p className="text-xs leading-snug text-white/90 mt-1">
            {c.creditPrefix}
            <a href={ACILEP_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
              acilep.org<span className="sr-only">{' '}{c.newTab}</span>
            </a>
            <br />
            {c.disclaimer}
          </p>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="w-full h-11 mt-2 rounded-[10px] bg-white text-base font-bold disabled:opacity-80"
            style={{ color: RED }}
          >
            {saving ? c.saving : c.save}
          </button>
          {saveError && <p role="alert" className="text-sm text-center font-semibold mt-2">{c.saveError}</p>}
        </div>

        <div lang={lang} className="grid grid-cols-2 divide-x divide-white/25 bg-[#7F1D1D] pb-[env(safe-area-inset-bottom)]">
          <TelLink href={HOTLINE_TEL} label={c.reportIce} number={HOTLINE} />
          <TelLink href={LEGAL_TEL} label={c.legalHelp} number={LEGAL_NUMBER} />
        </div>
      </div>
    </main>
  )
}
