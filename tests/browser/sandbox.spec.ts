import {test,expect} from "@playwright/test";
test("construction sandbox places well, tank, pipe and preserves session",async({page})=>{
 await page.route("https://cdn.jsdelivr.net/**",r=>r.fulfill({status:503,body:"offline"}));
 await page.route("https://raw.githubusercontent.com/GlobalEnergyMonitor/**",r=>r.fulfill({status:503,body:"offline"}));
 // This test checks deterministic fallback construction; geographic service tests are separate.
 await page.route("**/maps/oilcreek/**",r=>r.fulfill({status:404,body:"offline"}));
 await page.route("https://s3.amazonaws.com/elevation-tiles-prod/**",r=>r.fulfill({status:503,body:"offline"}));
 const aerialRequests:string[]=[];
 page.on("request",r=>{if(/imagery\.nationalmap\.gov|basemap\.nationalmap\.gov|\/maps\/oilcreek\/photo\.jpg/.test(r.url()))aerialRequests.push(r.url());});
 await page.goto("/?gpu=webgl");
 await page.locator("#dev3dMode").click();await expect(page.locator("#sandboxBackend")).toHaveText("WebGL 2",{timeout:30000});
 await expect(page.locator(".sandbox-header")).toContainText("6.144 × 6.144 m");
 await expect(page.locator("#sandboxCanvas")).toHaveAttribute("data-grid","false");
 await page.locator("#sandboxGrid").click();await expect(page.locator("#sandboxCanvas")).toHaveAttribute("data-grid","true");
 await page.locator("#sandboxGrid").click();await expect(page.locator("#sandboxCanvas")).toHaveAttribute("data-grid","false");
 const b=await page.locator("#sandboxCanvas").boundingBox();if(!b)throw Error("canvas absent");
 const click=async(x:number,y:number)=>page.mouse.click(b.x+b.width*x,b.y+b.height*y);
 await click(.50,.50);await expect(page.locator("#sandboxCounts")).toContainText("1 pozos");
 await page.locator('[data-build-tool="storage"]').click();await click(.60,.54);await expect(page.locator("#sandboxCounts")).toContainText("1 depósitos");
 await page.locator('[data-build-tool="pipeline"]').click();await click(.50,.50);await expect(page.locator("#sandboxStatus")).toContainText("destino");await click(.60,.54);await expect(page.locator("#sandboxCounts")).toContainText("1 tuberías");
 await page.screenshot({path:"test-results/sandbox-3d.png"});
 await page.locator("#sandboxOverview").click();await page.waitForTimeout(600);await page.screenshot({path:"test-results/sandbox-overview.png"});
 await page.locator("#sandboxResetCamera").click();
 await page.locator("#sandboxUndo").click();await expect(page.locator("#sandboxCounts")).toContainText("0 tuberías");
 await page.locator("#sandboxExit").click();await expect(page.locator("#startMenu")).toBeVisible();
 await page.locator("#dev3dMode").click();await expect(page.locator('[data-build-tool="well"]')).toBeEnabled();await expect(page.locator("#sandboxCounts")).toHaveText("1 pozos · 1 depósitos · 0 tuberías");
 await page.keyboard.press("Escape");await expect(page.locator("#startMenu")).toBeVisible();
 expect(aerialRequests).toEqual([]);
});
