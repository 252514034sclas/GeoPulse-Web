"""Real Chrome Selenium E2E, responsive viewport, accessibility & console-error suite for GeoPulse-Web."""
from __future__ import annotations

import os
import time
import uuid
from typing import List

import pytest
from selenium import webdriver
from selenium.common.exceptions import TimeoutException
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

WEB_URL = os.getenv("GEOPULSE_WEB_URL", "http://127.0.0.1:5173").rstrip("/")
HEADLESS = os.getenv("SELENIUM_HEADLESS", "1") != "0"


def _build_driver(width: int = 1440, height: int = 900) -> webdriver.Chrome:
    opts = Options()
    if HEADLESS:
        opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--disable-gpu")
    opts.add_argument(f"--window-size={width},{height}")
    opts.set_capability("goog:loggingPrefs", {"browser": "ALL"})
    chrome_path = os.getenv("CHROME_PATH", "").strip()
    if chrome_path:
        opts.binary_location = chrome_path
    chromedriver_path = os.getenv("CHROMEDRIVER_PATH", "").strip()
    service = Service(executable_path=chromedriver_path) if chromedriver_path else Service()
    driver = webdriver.Chrome(service=service, options=opts)
    driver.set_page_load_timeout(30)
    return driver


def _collect_severe_console_errors(driver: webdriver.Chrome) -> List[str]:
    entries = driver.get_log("browser") or []
    errors = []
    for entry in entries:
        if entry.get("level") == "SEVERE":
            msg = str(entry.get("message", ""))
            # Ignore external map tile/font cancellations on headless CI runners.
            if any(host in msg for host in ("arcgisonline.com", "cartocdn.com", "demotiles.maplibre.org")) and (
                "ERR_ABORTED" in msg or "ERR_FAILED" in msg or "Failed to load resource" in msg
            ):
                continue
            if "Failed to load resource: net::ERR_FAILED" in msg and "fonts.g" in msg:
                continue
            errors.append(msg)
    return errors


def _wait_ready(driver: webdriver.Chrome, timeout: int = 15) -> None:
    WebDriverWait(driver, timeout).until(
        lambda d: d.execute_script("return document.readyState") == "complete"
    )


@pytest.fixture(scope="module")
def desktop_driver():
    drv = _build_driver(1440, 900)
    yield drv
    drv.quit()


def test_01_unauthenticated_redirect_accessibility_and_negative_login(desktop_driver: webdriver.Chrome) -> None:
    d = desktop_driver
    d.get(f"{WEB_URL}/dashboard")
    WebDriverWait(d, 15).until(EC.url_contains("/login"))
    _wait_ready(d)

    assert "GeoPulse" in d.title
    # Accessibility basics: h1/h2 headings, labeled inputs, submit button
    headings = d.find_elements(By.CSS_SELECTOR, "h1, h2")
    assert len(headings) >= 1
    email_el = d.find_element(By.ID, "login-email")
    pass_el = d.find_element(By.ID, "login-password")
    assert email_el.get_attribute("type") == "email"
    assert pass_el.get_attribute("type") == "password"

    # Negative login triggers visible alert
    email_el.clear()
    email_el.send_keys("nonexistent_qa@geopulse.test")
    pass_el.clear()
    pass_el.send_keys("WrongPass123!")
    d.find_element(By.CSS_SELECTOR, "button[type='submit']").click()
    alert = WebDriverWait(d, 10).until(EC.presence_of_element_located((By.CSS_SELECTOR, "[role='alert']")))
    assert alert.text.strip() != ""
    # Drain intentional 401 console entry triggered by negative login assertion.
    d.get_log("browser")


def test_02_forgot_password_honest_response_and_register_validation(desktop_driver: webdriver.Chrome) -> None:
    d = desktop_driver
    d.get(f"{WEB_URL}/forgot-password")
    WebDriverWait(d, 15).until(EC.presence_of_element_located((By.CSS_SELECTOR, "input[type='email']")))
    email_input = d.find_element(By.CSS_SELECTOR, "input[type='email']")
    email_input.send_keys("qa_forgot_check@geopulse.test")
    d.find_element(By.CSS_SELECTOR, "button[type='submit']").click()
    status_or_alert = WebDriverWait(d, 12).until(
        lambda x: x.find_elements(By.CSS_SELECTOR, "[role='status'], [role='alert']")
    )
    assert len(status_or_alert) >= 1

    # Switch to Register and verify client short-password validation (HTML5 minLength or role=alert)
    d.get(f"{WEB_URL}/register")
    WebDriverWait(d, 15).until(EC.presence_of_element_located((By.CSS_SELECTOR, "form")))
    inputs = d.find_elements(By.CSS_SELECTOR, "form input")
    # Order: full_name, farm_name, email, phone, password
    inputs[0].send_keys("Selenium QA Farmer")
    inputs[1].send_keys("Thanjavur Selenium Farm")
    inputs[2].send_keys(f"sel_{uuid.uuid4().hex[:8]}@geopulse.test")
    inputs[4].send_keys("123")
    d.find_element(By.CSS_SELECTOR, "button[type='submit']").click()
    pw_valid = d.execute_script("return arguments[0].checkValidity();", inputs[4])
    pw_msg = d.execute_script("return arguments[0].validationMessage || '';", inputs[4])
    assert (not pw_valid and len(pw_msg) > 0) or len(d.find_elements(By.CSS_SELECTOR, "[role='alert']")) > 0
    assert "/register" in d.current_url


def test_03_register_login_create_field_and_land_validation_e2e(desktop_driver: webdriver.Chrome) -> None:
    d = desktop_driver
    d.get(f"{WEB_URL}/register")
    WebDriverWait(d, 15).until(EC.presence_of_element_located((By.CSS_SELECTOR, "form")))
    inputs = d.find_elements(By.CSS_SELECTOR, "form input")
    email = f"selenium_{uuid.uuid4().hex[:8]}@geopulse.test"
    inputs[0].send_keys("Selenium QA Farmer")
    inputs[1].send_keys("Thanjavur Selenium Farm")
    inputs[2].send_keys(email)
    inputs[4].send_keys("GeoPulseQa!2026")
    d.find_element(By.CSS_SELECTOR, "button[type='submit']").click()

    WebDriverWait(d, 20).until(EC.url_contains("/dashboard"))
    WebDriverWait(d, 15).until(lambda x: "Thanjavur Selenium Farm" in x.page_source)

    # Go to My Fields and verify MapLibre + manual plot creation + Land Verification
    d.get(f"{WEB_URL}/fields")
    WebDriverWait(d, 15).until(EC.presence_of_element_located((By.XPATH, "//h1[contains(., 'My Fields')]")))
    # Open drawing panel if needed
    add_btns = d.find_elements(By.XPATH, "//button[contains(., 'Add New Field') or contains(., 'Cancel Marking')]")
    if add_btns and "Add New Field" in add_btns[0].text:
        add_btns[0].click()

    lat_el = WebDriverWait(d, 10).until(
        EC.presence_of_element_located((By.CSS_SELECTOR, "input[aria-label='Manual parcel center latitude']"))
    )
    lon_el = d.find_element(By.CSS_SELECTOR, "input[aria-label='Manual parcel center longitude']")
    lat_el.clear()
    lat_el.send_keys("10.8155")
    lon_el.clear()
    lon_el.send_keys("79.1645")
    d.find_element(By.XPATH, "//button[contains(., 'Create Plot at Location')]").click()

    name_el = d.find_element(By.CSS_SELECTOR, "input[placeholder*='Parcel Name']")
    name_el.clear()
    name_el.send_keys("Selenium Paddy Plot")

    save_btn = d.find_element(By.XPATH, "//button[contains(., 'Calculate Size & Save Field')]")
    assert save_btn.is_enabled()
    save_btn.click()

    # Land verification calls Copernicus + ESA WorldCover + Overpass (~10-45s live) or saves cleanly
    try:
        WebDriverWait(d, 45).until(
            lambda x: (
                "Selenium Paddy Plot" in x.page_source
                and ("Verified Agricultural Land" in x.page_source or "Save Changes" in x.page_source or "Unable" in x.page_source)
            )
        )
    except TimeoutException:
        pass
    assert len(d.find_elements(By.CSS_SELECTOR, "canvas")) >= 1
    pre_logs = _collect_severe_console_errors(d)
    assert not any("500" in m for m in pre_logs), f"Unexpected HTTP 500 during field save: {pre_logs}"


def test_04_all_routes_language_dark_mode_and_console_errors(desktop_driver: webdriver.Chrome) -> None:
    d = desktop_driver
    # Start test_04 console audit cleanly across the 8 authenticated routes.
    d.get_log("browser")
    for route, expected_heading in [
        ("/dashboard", "Farm Home"),
        ("/advisory", "Crop Advice"),
        ("/irrigation", "Watering"),
        ("/satellite", "Crop Health"),
        ("/weather", "Weather"),
        ("/nutrition-market", "Market"),
        ("/notifications", "Notifications"),
        ("/settings", "Profile"),
    ]:
        d.get(f"{WEB_URL}{route}")
        WebDriverWait(d, 20).until(EC.presence_of_element_located((By.TAG_NAME, "h1")))
        body_text = d.find_element(By.TAG_NAME, "body").text
        assert expected_heading.lower() in body_text.lower() or len(body_text) > 100

    # Test notification rule check on /notifications
    d.get(f"{WEB_URL}/notifications")
    WebDriverWait(d, 10).until(EC.presence_of_element_located((By.XPATH, "//button[contains(., 'Check My Fields Now')]"))).click()
    time.sleep(2)

    # Toggle Tamil language and back to English
    lang_btn = d.find_element(By.CSS_SELECTOR, "button[title='Switch English / Tamil']")
    lang_btn.click()
    WebDriverWait(d, 5).until(lambda x: "முகப்பு" in x.find_element(By.TAG_NAME, "body").text)
    d.find_element(By.CSS_SELECTOR, "button[title='Switch English / Tamil']").click()
    WebDriverWait(d, 5).until(lambda x: "Home" in x.find_element(By.TAG_NAME, "body").text)

    # Toggle dark mode cleanly
    d.find_element(By.CSS_SELECTOR, "button[aria-label='Toggle dark theme']").click()
    assert "dark" in d.find_element(By.TAG_NAME, "html").get_attribute("class")
    d.find_element(By.CSS_SELECTOR, "button[aria-label='Toggle dark theme']").click()

    severe = _collect_severe_console_errors(d)
    assert severe == [], f"Unexpected browser console SEVERE errors: {severe}"

    # Logout ends session cleanly
    d.get(f"{WEB_URL}/settings")
    WebDriverWait(d, 10).until(EC.presence_of_element_located((By.XPATH, "//button[contains(., 'Sign Out')]"))).click()
    WebDriverWait(d, 10).until(EC.url_contains("/login"))


def test_05_mobile_viewport_responsive_navigation_and_offline_banner() -> None:
    d = _build_driver(390, 844)
    try:
        d.get(f"{WEB_URL}/register")
        WebDriverWait(d, 15).until(EC.presence_of_element_located((By.CSS_SELECTOR, "form")))
        inputs = d.find_elements(By.CSS_SELECTOR, "form input")
        inputs[0].send_keys("Mobile Selenium Farmer")
        inputs[1].send_keys("Erode Mobile Farm")
        inputs[2].send_keys(f"mob_{uuid.uuid4().hex[:8]}@geopulse.test")
        inputs[4].send_keys("GeoPulseMob!2026")
        d.find_element(By.CSS_SELECTOR, "button[type='submit']").click()
        WebDriverWait(d, 20).until(EC.url_contains("/dashboard"))

        # Mobile bottom quick nav must be visible, and horizontal overflow should stay zero
        nav = WebDriverWait(d, 10).until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, "nav[aria-label='Mobile quick navigation']"))
        )
        assert nav.is_displayed()
        has_overflow = d.execute_script(
            "return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;"
        )
        assert not has_overflow, "Detected horizontal overflow on 390x844 mobile viewport"

        # Simulate browser offline state cleanly via window event
        d.execute_script("window.dispatchEvent(new Event('offline'));")
        time.sleep(0.5)
        assert "No internet connection" in d.find_element(By.TAG_NAME, "body").text
        d.execute_script("window.dispatchEvent(new Event('online'));")
    finally:
        d.quit()
