"""Render PRIVACY.md into website/privacy.html so the site and the repository policy stay identical.
Handles only the Markdown the policy uses: headings, paragraphs, '-' lists, '---', **bold**, `code` and [links](url).
Usage: python scripts/build_privacy_page.py"""
import html
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'PRIVACY.md', ROOT / 'website' / 'privacy.html'


def inline(text):
    text = html.escape(text, quote=False)
    text = re.sub(r'`([^`]+)`', r'<code>\1</code>', text)
    text = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', text)
    text = re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', lambda m: f'<a href="{html.escape(m[2])}">{m[1]}</a>', text)
    return text


def render(md):
    out, para, items = [], [], []

    def flush():
        if para:
            out.append('<p>' + inline(' '.join(para)) + '</p>')
            para.clear()
        if items:
            out.append('<ul class="list">' + ''.join(f'<li>{inline(i)}</li>' for i in items) + '</ul>')
            items.clear()

    for line in md.splitlines():
        s = line.strip()
        if not s:
            flush()
        elif s == '---':
            flush(); out.append('<hr>')
        elif m := re.match(r'(#{1,3}) (.*)', s):
            flush(); n = len(m[1]); out.append(f'<h{n}>{inline(m[2])}</h{n}>')
        elif s.startswith('- '):
            if para:
                flush()
            items.append(s[2:])
        else:
            if items:
                flush()
            para.append(s)
    flush()
    return '\n'.join(out)


body = render(SRC.read_text(encoding='utf-8'))
# The page shell (header, footer, fonts, layout) lives in scripts/page_shell.html and is shared with the
# hand-maintained website/support.html. Its placeholders are {{TITLE}}, {{DESCRIPTION}}, {{CANONICAL}}, {{PAGE}}, {{BODY}}.
shell = (ROOT / 'scripts' / 'page_shell.html').read_text(encoding='utf-8')
page = (shell.replace('{{TITLE}}', 'Privacy | AI Chat Exporter')
        .replace('{{DESCRIPTION}}', 'Privacy policy for the AI Chat Exporter browser extension.')
        .replace('{{CANONICAL}}', 'https://chatexporter.flyz.dev/privacy')
        .replace('{{PAGE}}', 'privacy')
        .replace('{{BODY}}', body))
assert '{{' not in page, 'unfilled placeholder in scripts/page_shell.html'
OUT.write_text(page, encoding='utf-8', newline='\n')
print('PRIVACY_PAGE_OK', OUT, len(page))
