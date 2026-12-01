# 用本机浏览器（Playwright + Microsoft Edge 无头模式）真实渲染 tools/build/*.html 并截图。
# 每个状态一个 PNG，落到 docs/screens/；同时打印每张图的像素尺寸，供 INDEX.md 与正文引用。
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
BUILD = ROOT / 'tools' / 'build'
OUT = ROOT / 'docs' / 'screens'

# 截图顺序与 docs/screens/INDEX.md、正文逐条对应。
SHOTS = [
    # 前 10 张沿用最初的编号，避免远端仓库出现同名文件的两份历史命名；新增确认页状态接在后面。
    ('confirm-entitlement-unchecked', 'shot-01-confirm-entitlement-unchecked.png', 844),
    ('confirm-free-unchecked', 'shot-02-confirm-free-unchecked.png', 844),
    ('confirm-entitlement-checked', 'shot-03-confirm-entitlement-checked.png', 844),
    ('confirm-terms-sheet', 'shot-04-confirm-terms-sheet.png', 844),
    ('confirm-guest-visitor', 'shot-05-confirm-guest-visitor.png', 844),
    ('result-registered', 'shot-06-result-registered.png', 720),
    ('result-waitlisted', 'shot-07-result-waitlisted.png', 720),
    ('result-pending-review', 'shot-08-result-pending-review.png', 720),
    ('result-failed', 'shot-09-result-failed-quota-full.png', 760),
    ('result-failed-closed', 'shot-10-result-failed-closed.png', 760),
    ('confirm-loading', 'shot-11-confirm-loading.png', 600),
    ('confirm-submitting', 'shot-12-confirm-submitting.png', 900),
    ('confirm-submitted', 'shot-13-confirm-submitted.png', 900),
    ('confirm-submit-failed', 'shot-14-confirm-submit-failed.png', 940),
    ('confirm-free-checked', 'shot-15-confirm-free-checked.png', 844),
]

VIEWPORT_WIDTH = 390


def locate_edge():
    candidates = [
        pathlib.Path(r'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'),
        pathlib.Path(r'C:/Program Files/Microsoft/Edge/Application/msedge.exe'),
    ]
    for candidate in candidates:
        if candidate.exists():
            return candidate
    return None


sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    edge = locate_edge()
    if edge is None:
        print('EDGE NOT FOUND', file=sys.stderr)
        return 1

    manifest = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=str(edge))
        for name, filename, height in SHOTS:
            source = BUILD / (name + '.html')
            if not source.exists():
                print('missing html: ' + str(source), file=sys.stderr)
                return 1
            page = browser.new_page(
                viewport={'width': VIEWPORT_WIDTH, 'height': height},
                device_scale_factor=2,
            )
            page.goto(source.as_uri())
            page.wait_for_load_state('load')
            target = OUT / filename
            page.screenshot(path=str(target), full_page=True)
            size = target.stat().st_size
            box = page.evaluate('({w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight})')
            manifest.append({
                'state': name,
                'file': 'docs/screens/' + filename,
                'viewport': str(VIEWPORT_WIDTH) + 'x' + str(height),
                'cssPixels': str(box['w']) + 'x' + str(box['h']),
                'bytes': size,
            })
            print('shot ' + filename + ' css=' + str(box['w']) + 'x' + str(box['h']) + ' bytes=' + str(size))
            page.close()
        browser.close()

    manifest_path = ROOT / 'docs' / 'checks' / 'screens-manifest.json'
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + chr(10),
        encoding='utf-8',
    )
    print('shots=' + str(len(manifest)) + ' manifest=' + str(manifest_path.relative_to(ROOT)))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
