"""Playwright fetch + reload-diff across two fresh browser contexts."""
import asyncio

from playwright.async_api import TimeoutError as PWTimeout
from playwright.async_api import async_playwright

_sem = asyncio.Semaphore(2)
_pw = None
_browser = None

EXTRACT_JS = """() => {
  const ugc = [...document.querySelectorAll('[class*="review" i],[id*="review" i],[class*="rating" i],[id*="rating" i],[class*="comment" i],[class*="testimonial" i],[itemprop="review"],[data-hook*="review"]')];
  const prev = ugc.map(e => e.style.display); ugc.forEach(e => e.style.display = 'none');
  const text = (document.body && document.body.innerText) || '';
  ugc.forEach((e, i) => e.style.display = prev[i]);
  const timers = (text.match(/\\b\\d{1,2}:\\d{2}(:\\d{2})?\\b/g) || []);
  const stock = (text.match(/(only\\s+\\d+\\s+left(?:\\s+in\\s+stock)?|\\d+\\s+(left|remaining) in stock)/gi) || []);
  const checkboxes = [...document.querySelectorAll('input[type=checkbox]')].map(c => ({
    checked: c.checked, label: ((c.closest('label')||(c.id && document.querySelector('label[for="'+c.id+'"]'))||c.parentElement||{}).innerText || '')}));
  const buttons = [...document.querySelectorAll('button,a.btn,[role=button]')].map(b => {
    const r = b.getBoundingClientRect(); return {text: (b.innerText || b.textContent || '').trim(), w: r.width, h: r.height}; }).filter(b => b.w*b.h>0);
  const small_text = [...document.querySelectorAll('small,span,p,div')].filter(e => e.children.length===0 && typeof e.innerText === 'string' && e.innerText && e.innerText.length<120).map(e => {
    const s = getComputedStyle(e); return {text: e.innerText, font_px: parseFloat(s.fontSize), contrast: 7}; })
    .filter(x => x.font_px < 11);
  return {text, timers, stock, checkboxes, buttons, small_text};
}"""


async def _browser_inst():
    global _pw, _browser
    if _browser is None:
        _pw = await async_playwright().start()
        _browser = await _pw.chromium.launch()
    return _browser


async def _load(url, shot_path=None):
    b = await _browser_inst()
    ctx = await b.new_context(viewport={"width": 1280, "height": 900})
    await ctx.route("**/*", lambda r: r.abort() if r.request.resource_type in ("media", "font") else r.continue_())
    page = await ctx.new_page()
    try:
        try:
            await page.goto(url, wait_until="domcontentloaded", timeout=15000)
        except PWTimeout:
            pass  # slow trackers/ads: analyze whatever has rendered so far
        await page.wait_for_timeout(1200)
        dom = await page.evaluate(EXTRACT_JS)
        # Only timers that actually tick within one load count as countdowns; static clock text is ignored.
        await page.wait_for_timeout(1500)
        later = (await page.evaluate(EXTRACT_JS)).get("timers", [])
        dom["timers"] = [a for a, b in zip(dom["timers"], later) if a != b]
        if shot_path:
            await page.screenshot(path=shot_path, full_page=True)
        return dom
    finally:
        await ctx.close()


async def fetch_twice(url, shot_path=None):
    async with _sem:
        a = await _load(url, shot_path)
        await asyncio.sleep(1)
        b = await _load(url)
    return a, b


async def shutdown():
    if _browser:
        await _browser.close()
    if _pw:
        await _pw.stop()
