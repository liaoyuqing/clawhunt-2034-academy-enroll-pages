# 版式检查：对每个状态页读取关键元素的真实几何与可见文本，确认截图不是空白或错位。
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
BUILD = ROOT / 'tools' / 'build'

TARGETS = {
    'confirm-entitlement-unchecked': ['.submit', '.entitlement', '.agree__box'],
    'confirm-free-unchecked': ['.submit', '.notice--cancel'],
    'confirm-entitlement-checked': ['.submit', '.agree__box--on'],
    'confirm-terms-sheet': ['.sheet', '.sheet__text'],
    'confirm-guest-visitor': ['.row--last'],
    'confirm-loading': ['.loading__text'],
    'confirm-submitting': ['.submit', '.notice--cancel'],
    'confirm-submitted': ['.submit', '.agree__box--on'],
    'confirm-submit-failed': ['.notice--error', '.submit'],
    'confirm-free-checked': ['.submit', '.agree__box--on'],
    'result-registered': ['.reminder__button', '.result__title'],
    'result-waitlisted': ['.badge--waitlist', '.result__title'],
    'result-pending-review': ['.result__title'],
    'result-failed': ['.back', '.failure__text'],
    'result-failed-closed': ['.back', '.failure__text'],
}

sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')


def locate_edge():
    candidates = [
        pathlib.Path(r'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'),
        pathlib.Path(r'C:/Program Files/Microsoft/Edge/Application/msedge.exe'),
    ]
    for candidate in candidates:
        if candidate.exists():
            return candidate
    return None


def main():
    edge = locate_edge()
    if edge is None:
        print('EDGE NOT FOUND', file=sys.stderr)
        return 1
    report = []
    problems = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=str(edge))
        for name, selectors in TARGETS.items():
            page = browser.new_page(viewport={'width': 390, 'height': 900})
            page.goto((BUILD / (name + '.html')).as_uri())
            page.wait_for_load_state('load')
            entry = {'state': name, 'elements': []}
            for sel in selectors:
                node = page.query_selector(sel)
                if node is None:
                    problems.append(name + ': missing ' + sel)
                    entry['elements'].append({'selector': sel, 'found': False})
                    continue
                box = node.bounding_box()
                visible = node.is_visible()
                text = (node.inner_text() or '').strip()
                entry['elements'].append({
                    'selector': sel,
                    'found': True,
                    'visible': visible,
                    'width': round(box['width'], 1) if box else 0,
                    'height': round(box['height'], 1) if box else 0,
                    'text': text[:60],
                })
                if not visible or not box or box['width'] <= 0 or box['height'] <= 0:
                    problems.append(name + ': invisible or zero-size ' + sel)
            report.append(entry)
            page.close()
        browser.close()
    out = ROOT / 'docs' / 'checks' / 'layout-check.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(report, ensure_ascii=False, indent=2) + chr(10), encoding='utf-8')
    for entry in report:
        for el in entry['elements']:
            print(entry['state'] + ' ' + el['selector']
                  + ' visible=' + str(el.get('visible'))
                  + ' box=' + str(el.get('width')) + 'x' + str(el.get('height'))
                  + ' text=' + el.get('text', '').replace(chr(10), ' '))
    print('states=' + str(len(report)) + ' problems=' + str(len(problems)))
    for item in problems:
        print('PROBLEM ' + item, file=sys.stderr)
    return 0 if not problems else 1


if __name__ == '__main__':
    raise SystemExit(main())
