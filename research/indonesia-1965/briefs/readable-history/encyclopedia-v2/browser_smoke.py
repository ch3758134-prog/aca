#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Real Chromium smoke test for the complete offline encyclopedia.
Run in repository with Playwright installed and Chrome available.
Does not connect to any external sources and does not modify evidence.
"""
from pathlib import Path
import csv
import re
import sys
from playwright.sync_api import sync_playwright

HOME = Path(__file__).resolve().parent
FULL = HOME / "standalone-full.html"
CHECKS = []

def check(name, test):
    if not test:
        raise AssertionError(f"FAIL: {name}")
    CHECKS.append(name)
    print(f"PASS: {name}", flush=True)

def main():
    check("complete HTML artifact exists", FULL.is_file() and FULL.stat().st_size > 3_500_000)
    records = HOME.parents[2] / "archive" / "records"
    def canonical_count(name, field, pattern):
        with (records / name).open(encoding="utf-8-sig", newline="") as fh:
            return sum(bool(re.fullmatch(pattern, row[field].strip())) for row in csv.DictReader(fh))
    expected_claims = canonical_count("claim-ledger.csv", "claim_id", r"C\d+")
    expected_sources = canonical_count("source-register.csv", "source_id", r"S\d+")
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True, args=["--no-sandbox"])
        try:
            page = browser.new_page(viewport={"width": 1440, "height": 900}, locale="zh-CN")
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.goto(FULL.as_uri(), wait_until="load", timeout=45_000)
            page.locator("#counts").wait_for()
            text = page.locator("#counts").inner_text()
            check("entire claims loaded", bool(re.search(r"\d+条事实", text)) and int(re.search(r"(\d+)条事实", text).group(1)) == expected_claims)
            check("complete source ledger loaded", bool(re.search(r"\d+条来源", text)) and int(re.search(r"(\d+)条来源", text).group(1)) == expected_sources)
            check("continuous history rendered", page.locator("#main .process-body").count() > 0)
            check("nonempty 82-process reader", page.locator("button.process-tab").count() >= 82)

            page.locator("nav.menu button[data-view='g30s']").click()
            check("G30S topic is a full reader, not only a menu", page.locator("#main .topic-section .process").count() >= 25)
            check("G30S topic has no missing process placeholders", "历史过程待同步" not in page.locator("#main").inner_text())
            page.locator("#main button[data-go='g30s'][data-id='authority']").first.click()
            check("G30S authority section deep-link and new legal narrative", page.locator("#pr-031-authority").count() == 1 and "C133" in page.locator("#pr-031-authority").inner_text())
            check("new multi-paragraph narrative renders paragraphs", page.locator("#pr-031-authority .reader p").count() >= 3)
            page.locator("#pr-031-authority button[data-id='C133']").click()
            check("G30S claim link opens exact historical claim", page.locator("#fC133").count() == 1)
            page.go_back(wait_until="load")
            check("browser back restores G30S authority section", page.locator("#pr-031-authority").count() == 1)
            page.goto(FULL.as_uri()+"#g30s/background", wait_until="load")
            check("G30S land court institutional narrative links central court claim", page.locator("#pr-027-land-courts").count() == 1 and "C3062" in page.locator("#pr-027-land-courts").inner_text())
            check("G30S political coalition distinguishes contemporary source", page.locator("#pr-028-sukarnoist").count() == 1 and "C1247" in page.locator("#pr-028-sukarnoist").inner_text())
            page.locator("#pr-027-land-courts button[data-id='C3062']").click()
            check("central land court claim deep-links from topic", page.locator("#fC3062").count() == 1)
            page.goto(FULL.as_uri()+"#g30s/background", wait_until="load")
            check("G30S congress narrative links roster evidence", page.locator("#pr-026-cc-congress").count() == 1 and "C3070" in page.locator("#pr-026-cc-congress").inner_text())
            page.goto(FULL.as_uri()+"#organizations/pki-central-committee-1959", wait_until="load")
            check("1959 full and candidate memberships are distinguished", page.evaluate("window.HIST.roles.filter(r=>r.organization==='pki-central-committee-1959'&&r.role==='正式中央委员').length") == 35 and page.evaluate("window.HIST.roles.filter(r=>r.organization==='pki-central-committee-1959'&&r.role==='候补中央委员').length") == 11)
            check("1959 chair roles are separate records", page.evaluate("window.HIST.roles.filter(r=>r.organization==='pki-central-committee-1959'&&['主席','第一副主席','第二副主席'].includes(r.role)).length") == 3)
            page.goto(FULL.as_uri()+"#organizations/pki-central-committee-1954", wait_until="load")
            check("1954 committee has thirteen full and three candidate entries", page.evaluate("window.HIST.roles.filter(r=>r.organization==='pki-central-committee-1954'&&r.role==='中央委员').length") == 13 and page.evaluate("window.HIST.roles.filter(r=>r.organization==='pki-central-committee-1954'&&r.role==='候补中央委员').length") == 3)
            check("1954 Secretariat has three distinct offices", page.evaluate("window.HIST.roles.filter(r=>r.organization==='pki-secretariat-1954').length") == 3)
            page.goto(FULL.as_uri()+"#people/person-k-supit-1954-roster", wait_until="load")
            check("1954 ambiguous identity not conflated with 1959 person", "暂不合并" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#people/person-rewang", wait_until="load")
            check("person backlinks use explicit historical process IDs", page.locator(".entity-context button[data-id='pr-026-cc-congress']").count() == 1 and page.locator(".entity-context button[data-id='pr-033c']").count() == 1)
            check("person backlinks include exact role evidence", page.locator(".entity-context button[data-id='C3070']").count() == 1)
            page.goto(FULL.as_uri()+"#organizations/pki-central-committee-1959", wait_until="load")
            check("organization backlinks expose independent congress event", page.locator(".entity-context button[data-id='event-pki-sixth-congress-1959']").count() == 1)
            page.locator(".entity-context button[data-id='pr-026-cc-congress']").click()
            check("organization to historical narrative backlink navigates", page.locator("#pr-026-cc-congress").count() == 1)
            page.goto(FULL.as_uri()+"#events/event-pki-sixth-congress-1959", wait_until="load")
            check("1959 election event links exact process", "35名正式中央委员" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#g30s/background", wait_until="load")
            check("1962 and 1964 institutional transition integrated in topic", page.locator("#pr-028-party-conference-1964").count() == 1 and "C3077" in page.locator("#pr-028-party-conference-1964").inner_text())
            page.goto(FULL.as_uri()+"#events/event-pki-national-conference-1964", wait_until="load")
            check("1964 proposal remains distinguished from election outcome", "不能把提案写成选举结果" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#sources/S1595", wait_until="load")
            check("contemporary 1964 pamphlet has a direct source record", "Djadilah Komunis" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#g30s/foreign", wait_until="load")
            check("foreign relations section deep-link", page.locator("#pr-032-foreign-policy").count() == 1 and "C205" in page.locator("#pr-032-foreign-policy").inner_text())
            page.goto(FULL.as_uri()+"#g30s/underground", wait_until="load")
            check("underground topic retains source transmission context", "1968年北京外文出版社" in page.locator("#pr-033c").inner_text())
            check("G30S overseas delegation narrative is linked", page.locator("#pr-033-exile-delegation").count() == 1 and "C3060" in page.locator("#pr-033-exile-delegation").inner_text())
            page.goto(FULL.as_uri()+"#organizations/pki-bpkk-1968", wait_until="load")
            check("BPKK officers have distinct linked profiles", "Tom Iljas" in page.locator("#main").inner_text() and "Munandar" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#events/event-pki-bpkk-1968", wait_until="load")
            check("BPKK event is independent", "未能召开" in page.locator("#main h2").inner_text())
            page.goto(FULL.as_uri()+"#sources/S1503", wait_until="load")
            check("Hill source author corrected", "David T. Hill" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#g30s/underground", wait_until="load")
            page.set_viewport_size({"width": 390, "height": 844})
            check("G30S topic mobile has no horizontal overflow", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"))
            page.set_viewport_size({"width": 1440, "height": 900})

            page.goto(FULL.as_uri()+"#g30s/aftermath", wait_until="load")
            check("Blitar civilian food and family history visible", page.locator("#pr-034-blitar-food").count() == 1 and page.locator("#pr-034-blitar-foster").count() == 1)
            check("Blitar civilian political and religious history visible", page.locator("#pr-034-blitar-civil").count() == 1 and "C3066" in page.locator("#pr-034-blitar-civil").inner_text())
            page.goto(FULL.as_uri()+"#people/person-zainab-blitar-witness", wait_until="load")
            check("pseudonymous civilian profile preserves uncertainty", "化名" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#organizations/blitar-embah-wali-community", wait_until="load")
            check("distinct civic community has three sourced roles", all(n in page.locator("#main").inner_text() for n in ["Setiaji","Kasman","Prawiro"]))
            page.goto(FULL.as_uri()+"#events/event-blitar-1971-religious-detention", wait_until="load")
            check("1971 Blitar civic detention opens as separate event", "1971" in page.locator("#main h2").inner_text())

            page.locator("nav.menu button[data-view='people']").click()
            check("people section opens", page.locator("#main").inner_text().count("人物") > 0)
            page.locator("#q").fill("塞马温")
            page.locator("#q").press("Enter")
            check("person search returns matching content", "塞马温" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#people/person-semaun", wait_until="load")
            check("deep-linked person opens", "塞马温" in page.locator("#main h2").inner_text())

            page.goto(FULL.as_uri()+"#read/pr-010b", wait_until="load")
            check("new independent labor process opens", "铁路公司" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#events/event-1923-vstp-railway-strike", wait_until="load")
            check("standalone event linked", "1923年" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#sources/S913", wait_until="load")
            check("source lookup in full edition", "Ingleson" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#sources/S028", wait_until="load")
            shared = page.locator("#main").inner_text()
            check("same-document registry cards identified", "共享来源网址" in shared and "S135" in shared and "S1360" in shared)


            page.locator("nav.menu button[data-view='chrono']").click()
            page.locator("#from").fill("1965")
            page.locator("#from").press("Tab")
            check("year-filtered claims render", page.locator("#main .fact").count() > 0)

            page.set_viewport_size({"width": 390, "height": 844})
            page.locator("nav.menu button[data-view='events']").click()
            check("mobile narrow viewport still shows content", page.locator("#main").is_visible())
            check("mobile has no page-level horizontal overflow", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"))
            page.goto(FULL.as_uri()+"#read/pr-037b", wait_until="load")
            check("1996 PRD process has authoritative C2933 citation", "C2933" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#events/event-1996-prd-crackdown", wait_until="load")
            check("1996 PRD event opens after data sync", "1996" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#sources/S1542", wait_until="load")
            check("new contemporaneous primary reporting linked", "Human Rights Watch" in page.locator("#main").inner_text())

            page.goto(FULL.as_uri()+"#people/person-den-hollander-vstp-1913", wait_until="load")
            check("earlier curated person is retained", "Hollander" in page.locator("#main h2").inner_text())
            page.goto(FULL.as_uri()+"#read/pr-033f", wait_until="load")
            check("West Kalimantan relief history opens", "C2990" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#events/event-1968-westkal-refugee-committee", wait_until="load")
            check("West Kalimantan independent event opens", "难民" in page.locator("#main").inner_text())
            check("all latest claim shards loaded", page.evaluate("window.HIST.claims.length") == expected_claims)
            page.goto(FULL.as_uri()+"#read/pr-024a-local-work", wait_until="load")
            check("women's labour history links implementing regulation", "C3051" in page.locator("#main").inner_text())
            page.goto(FULL.as_uri()+"#sources/S1590", wait_until="load")
            check("new labour regulation source opens", "Peraturan Pemerintah No. 4" in page.locator("#main").inner_text())
            check("no unhandled JavaScript errors", not errors)
        finally:
            browser.close()
    print(f"CHROMIUM_OFFLINE_SMOKE: PASS {len(CHECKS)} checks", flush=True)

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"CHROMIUM_OFFLINE_SMOKE: FAIL {exc}", file=sys.stderr)
        raise
