import {expect, test, type Page} from '@playwright/test';

async function openQuestion(page: Page) {
    await page.goto('./', {waitUntil: 'domcontentloaded'});
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.getByRole('button', {name: 'Sure', exact: true}).click();
    await expect(page.getByRole('heading')).toHaveText('Will you be my Valentine?');
}

async function expectNoInViewport(page: Page) {
    const bounds = await page.locator('#noBtn').evaluate(button => {
        const rect = button.getBoundingClientRect();
        const viewport = window.visualViewport;
        const x = viewport?.offsetLeft ?? 0;
        const y = viewport?.offsetTop ?? 0;
        return [rect.left - x, rect.top - y,
            x + (viewport?.width ?? innerWidth) - rect.right,
            y + (viewport?.height ?? innerHeight) - rect.bottom];
    });
    for (const inset of bounds) expect(inset).toBeGreaterThanOrEqual(15.5);
}

async function dodgeNo(page: Page, hasTouch: boolean) {
    const no = page.locator('#noBtn');
    if (hasTouch) {
        await no.tap();
    } else {
        const rect = await no.boundingBox();
        if (!rect) throw new Error('No button is missing.');
        await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    }
    await expect(no).toHaveAttribute('data-moved', 'true');
}

test('Yes replaces the old screen and keeps layout stable while the final image loads', async ({page}) => {
    let releaseImage: (() => void) | undefined;
    const imageReady = new Promise<void>(resolve => { releaseImage = resolve; });
    await page.route('**/cats_hugging.gif', async route => {
        await imageReady;
        await route.continue();
    });
    await openQuestion(page);
    const heading = page.getByRole('heading');
    await expect(page.locator('section')).toHaveCSS('animation-name', 'none');
    const before = await heading.boundingBox();
    await page.getByRole('button', {name: '❤ Yes', exact: true}).click();
    await expect(heading).toHaveText('Thought you would say no <3');
    await expect(page.locator('section')).toHaveCSS('animation-name', 'none');
    await expect(page.getByAltText('Kitten with Rose')).toHaveCount(0);
    await expect(page.getByRole('button')).toHaveCount(0);
    await expect(heading).toBeFocused();
    expect(await heading.boundingBox()).toEqual(before);
    releaseImage?.();
    await expect(page.getByAltText('Hugging Cats')).toHaveJSProperty('complete', true);
    await expect(page.getByAltText('Hugging Cats')).not.toHaveJSProperty('naturalWidth', 0);
    expect(await heading.boundingBox()).toEqual(before);
});

test('No stays in view through repeated mouse or touch escapes without shifting Yes', async ({page, hasTouch}) => {
    // Stress the destinations separately from the slide's timing and path below.
    await page.emulateMedia({reducedMotion: 'reduce'});
    await openQuestion(page);
    const yes = page.locator('#yesBtn');
    const originalYes = await yes.boundingBox();
    // Include both random extremes, then a repeatable spread of positions.
    await page.evaluate(() => {
        let call = 0;
        Math.random = () => {
            call += 1;
            if (call <= 2) return 0;
            if (call <= 4) return 1;
            return (call * 0.61803398875) % 1;
        };
    });
    for (let i = 0; i < 60; i += 1) {
        await dodgeNo(page, hasTouch);
        await expectNoInViewport(page);
        expect(await yes.boundingBox()).toEqual(originalYes);
    }
    await yes.click();
    await expect(page.getByRole('heading')).toHaveText('Thought you would say no <3');
    await expect(page.locator('#noBtn')).toHaveCount(0);
});

test('No slides away from its current position and the whole path stays in view', async ({page, hasTouch}) => {
    await openQuestion(page);
    const no = page.locator('#noBtn');
    const before = await no.boundingBox();
    await page.evaluate(() => { Math.random = () => 0; });
    await dodgeNo(page, hasTouch);

    const slide = await no.evaluate(button => {
        const animation = button.getAnimations().find(item => item instanceof CSSTransition
            && item.transitionProperty === 'transform');
        if (!animation) throw new Error('No should slide away instead of jumping.');
        if (animation.effect?.getTiming().duration !== 400 || animation.effect.getTiming().easing !== 'ease') {
            throw new Error('No must retain the original 0.4s ease CSS transition.');
        }
        animation.pause();
        const samples = [0, 100, 200, 300, 400].map(time => {
            animation.currentTime = time;
            const rect = button.getBoundingClientRect();
            return {x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom};
        });
        animation.finish();
        return samples;
    });
    if (!before) throw new Error('No button is missing.');
    expect(slide[0].x).toBeCloseTo(before.x, 1);
    expect(slide[0].y).toBeCloseTo(before.y, 1);
    expect(slide[2].x).toBeGreaterThan(slide[4].x);
    expect(slide[2].x).toBeLessThan(slide[0].x);
    const viewport = page.viewportSize();
    if (!viewport) throw new Error('Viewport is missing.');
    for (const rect of slide) {
        expect(rect.x).toBeGreaterThanOrEqual(15.5);
        expect(rect.y).toBeGreaterThanOrEqual(15.5);
        expect(rect.right).toBeLessThanOrEqual(viewport.width - 15.5);
        expect(rect.bottom).toBeLessThanOrEqual(viewport.height - 15.5);
    }
    await expectNoInViewport(page);
});

test('a moved button is clamped again after resizing and rotation', async ({page, hasTouch}) => {
    await openQuestion(page);
    await page.evaluate(() => { Math.random = () => 1; });
    await dodgeNo(page, hasTouch);
    for (const viewport of [{width: 320, height: 568}, {width: 568, height: 320}, {width: 240, height: 240}]) {
        await page.setViewportSize(viewport);
        await expect.poll(async () => {
            const rect = await page.locator('#noBtn').boundingBox();
            return rect && rect.x + rect.width <= viewport.width - 15.5
                && rect.y + rect.height <= viewport.height - 15.5;
        }).toBe(true);
        await expectNoInViewport(page);
    }
});

test('small portrait and landscape layouts fit without horizontal scrolling', async ({page}) => {
    for (const viewport of [{width: 320, height: 568}, {width: 568, height: 320}]) {
        await page.setViewportSize(viewport);
        await openQuestion(page);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await expect(page.locator('#yesBtn')).toBeInViewport({ratio: 1});
        await expect(page.locator('#noBtn')).toBeInViewport({ratio: 1});
        await page.locator('#yesBtn').click();
        await expect(page.getByRole('heading')).toBeInViewport({ratio: 1});
    }
});

test('pinch zoom keeps the escaped button inside the visible viewport', async ({page, browserName, hasTouch}) => {
    test.skip(browserName !== 'chromium', 'Page scale emulation uses the Chromium DevTools protocol.');
    await openQuestion(page);
    await page.evaluate(() => { Math.random = () => 1; });
    await dodgeNo(page, hasTouch);
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setPageScaleFactor', {pageScaleFactor: 2});
    await expect.poll(async () => page.locator('#noBtn').evaluate(button => {
        const viewport = window.visualViewport;
        if (!viewport) return false;
        const rect = button.getBoundingClientRect();
        return rect.left >= viewport.offsetLeft + 15.5 && rect.top >= viewport.offsetTop + 15.5
            && rect.right <= viewport.offsetLeft + viewport.width - 15.5
            && rect.bottom <= viewport.offsetTop + viewport.height - 15.5;
    })).toBe(true);
    await expectNoInViewport(page);
    await session.detach();
});

test('keyboard users can advance both screens and reduced motion is respected', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto('./');
    // Safari's initial Tab behavior follows the host OS keyboard preference.
    await page.getByRole('button', {name: 'Sure'}).focus();
    await expect(page.getByRole('button', {name: 'Sure'})).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading')).toHaveText('Will you be my Valentine?');
    await expect(page.getByRole('heading')).toBeFocused();
    expect(await page.locator('section').evaluate(element => getComputedStyle(element).animationName)).toBe('none');
    await page.keyboard.press('Tab');
    await expect(page.locator('#yesBtn')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading')).toHaveText('Thought you would say no <3');
});

test('No clicks preserve the original desktop link and mobile escape', async ({page}) => {
    await openQuestion(page);
    if (/Mobi|Android/i.test(await page.evaluate(() => navigator.userAgent))) {
        await page.locator('#noBtn').focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('#noBtn')).toHaveAttribute('data-moved', 'true');
        await expect(page).toHaveURL(/\/projects\/ihaveaquestion\/$/);
        return;
    }
    const navigation = page.waitForRequest('https://youtu.be/dQw4w9WgXcQ');
    await page.route('https://youtu.be/**', async route => { await route.fulfill({body: 'Surprise'}); });
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.locator('#noBtn')).toBeFocused();
    await page.keyboard.press('Enter');
    await navigation;
});

test('one hover plays one boom even when the mouse moves within the button', async ({page, hasTouch}) => {
    test.skip(hasTouch, 'Mouse hover behavior only applies to desktop.');
    await page.addInitScript(() => {
        HTMLMediaElement.prototype.play = function () {
            if (this.src.endsWith('/vine_boom.mp3')) {
                const root = document.documentElement;
                root.dataset.boomPlays = String(Number(root.dataset.boomPlays ?? '0') + 1);
            }
            return Promise.resolve();
        };
    });
    await openQuestion(page);
    const no = page.locator('#noBtn');
    const rect = await no.boundingBox();
    if (!rect) throw new Error('No button is missing.');
    await page.evaluate(() => { Math.random = () => 0; });
    await page.mouse.move(rect.x + 4, rect.y + rect.height / 2);
    await expect(page.locator('html')).toHaveAttribute('data-boom-plays', '1');

    // Hold the slide at its start to keep subsequent mouse movements in the same hover.
    await no.evaluate(button => {
        const slide = button.getAnimations().find(item => item instanceof CSSTransition
            && item.transitionProperty === 'transform');
        if (!slide) throw new Error('The original CSS transition is missing.');
        slide.pause();
        slide.currentTime = 0;
    });
    for (let x = 6; x <= 14; x += 2) {
        await page.mouse.move(rect.x + x, rect.y + rect.height / 2);
    }
    await expect(page.locator('html')).toHaveAttribute('data-boom-plays', '1');
});

test('click sounds stay muted on mobile as in the original', async ({page}) => {
    await page.addInitScript(() => {
        HTMLMediaElement.prototype.play = function () {
            if (this.src.endsWith('/click.mp3')) document.documentElement.dataset.clickPlayed = 'true';
            return Promise.resolve();
        };
    });
    await openQuestion(page);
    await page.locator('#yesBtn').click();
    const mobile = /Mobi|Android/i.test(await page.evaluate(() => navigator.userAgent));
    expect(await page.locator('html').getAttribute('data-click-played')).toBe(mobile ? null : 'true');
});
