import {test,expect} from "@playwright/test";
const ring=[[-125,25],[-125,50],[-65,50],[-65,25],[-125,25]];
function snapshot(year:number,count:number){
 const polity={type:"Feature",properties:{OBJECTID:1,Year:year,Type:"POLITY",Name:"United States"},geometry:{type:"Polygon",coordinates:[ring]}};
 return {type:"FeatureCollection",features:[polity,...Array.from({length:count-1},(_,i)=>({...polity,properties:{OBJECTID:i+2,Year:year,Type:"OTHER",Name:"fixture"}}))]};
}
test("GPU fallback, eight scenarios, historical panel, clock and save",async({page})=>{
 await page.route("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json",r=>r.fulfill({json:{type:"Topology",objects:{land:{type:"GeometryCollection",geometries:[{type:"Polygon",arcs:[[0]]}]}},arcs:[ring]}}));
 await page.route("**/ne_50m_geography_regions_polys.geojson",r=>r.fulfill({json:{type:"FeatureCollection",features:[]}}));
 await page.route("https://raw.githubusercontent.com/GlobalEnergyMonitor/**",r=>r.fulfill({status:503,body:"test offline"}));
 await page.route("**/data/cliopatria/*.geojson",r=>{
   const year=Number(r.request().url().match(/(\d{4})\.geojson/)?.[1]);
   const counts:Record<number,number>={1866:700,1868:684,1900:656,1905:657};
   return counts[year]?r.fulfill({json:snapshot(year,counts[year])}):r.fulfill({status:404});
 });
 await page.goto("/?gpu=webgl");
 await page.getByRole("button",{name:"Nueva partida"}).click();
 await expect(page.locator(".scenario-card")).toHaveCount(8);
 await page.locator(".scenario-card").filter({hasText:"1866"}).click();
 await expect(page.locator("#introTitle")).toContainText("Los pioneros");
 await expect(page.locator("#introStatus")).toContainText("Mapa histórico preparado",{timeout:30000});
 await page.getByRole("button",{name:"Comenzar la partida"}).click();
 await expect(page.locator("#status")).toContainText("WebGL 2");
 await expect(page.locator("#year")).toHaveText("01/01/1866");
 const box=await page.locator("#map").boundingBox();if(!box)throw Error("canvas");
 await page.mouse.click(box.x+(-79.66+180)/360*box.width,box.y+(90-41.61)/180*box.height);
 await expect(page.locator("#oilName")).toContainText("United States");
 await expect(page.locator("#oilList")).toContainText("Titusville");
 await page.locator("#play").click();
 await expect(page.locator("#year")).not.toHaveText("01/01/1866");
 await page.locator("#pause").click();const date=await page.locator("#year").textContent();
 await page.waitForTimeout(150);await expect(page.locator("#year")).toHaveText(date!);
 await page.locator("#openMenu").click();await page.locator("#saveGame").click();
 await expect(page.locator("#menuNotice")).toContainText("guardada");
 await page.reload();await expect(page.locator("#loadGame")).toBeVisible();
 await page.locator("#loadGame").click();await expect(page.locator("#year")).toHaveText(date!);
 await page.locator("#openMenu").click();await page.locator("#newGame").click();
 page.once("dialog",d=>d.accept());await page.locator(".scenario-card").filter({hasText:"1900"}).click();
 await expect(page.locator("#introStatus")).toContainText("Mapa histórico preparado",{timeout:30000});
 await page.locator("#beginScenario").click();await expect(page.locator("#year")).toHaveText("01/01/1900");
});
