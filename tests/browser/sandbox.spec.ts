import {test,expect} from "@playwright/test";
test("construction sandbox places well, tank, pipe and preserves session",async({page})=>{
 await page.route("https://cdn.jsdelivr.net/**",r=>r.fulfill({status:503,body:"offline"}));
 await page.route("https://raw.githubusercontent.com/GlobalEnergyMonitor/**",r=>r.fulfill({status:503,body:"offline"}));
 await page.goto("/?gpu=webgl");
 await page.locator("#dev3dMode").click();await expect(page.locator("#sandboxBackend")).toHaveText("WebGL 2",{timeout:30000});
 const b=await page.locator("#sandboxCanvas").boundingBox();if(!b)throw Error("canvas absent");
 const click=async(x:number,y:number)=>page.mouse.click(b.x+b.width*x,b.y+b.height*y);
 await click(.50,.50);await expect(page.locator("#sandboxCounts")).toContainText("1 pozos");
 await page.locator('[data-build-tool="storage"]').click();await click(.60,.54);await expect(page.locator("#sandboxCounts")).toContainText("1 depósitos");
 await page.locator('[data-build-tool="pipeline"]').click();await click(.50,.50);await expect(page.locator("#sandboxStatus")).toContainText("destino");await click(.60,.54);await expect(page.locator("#sandboxCounts")).toContainText("1 tuberías");
 await page.screenshot({path:"test-results/sandbox-3d.png"});
 await page.locator("#sandboxUndo").click();await expect(page.locator("#sandboxCounts")).toContainText("0 tuberías");
 await page.locator("#sandboxExit").click();await expect(page.locator("#startMenu")).toBeVisible();
 await page.locator("#dev3dMode").click();await expect(page.locator('[data-build-tool="well"]')).toBeEnabled();await expect(page.locator("#sandboxCounts")).toHaveText("1 pozos · 1 depósitos · 0 tuberías");
 await page.keyboard.press("Escape");await expect(page.locator("#startMenu")).toBeVisible();
});
