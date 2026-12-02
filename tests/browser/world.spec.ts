import {test,expect,type Page} from "@playwright/test";
const ring=[[-125,25],[-125,50],[-65,50],[-65,25],[-125,25]];
function snapshot(year:number,count:number){
 const polity={type:"Feature",properties:{OBJECTID:1,Year:year,Type:"POLITY",Name:"United States"},geometry:{type:"Polygon",coordinates:[ring]}};
 const mexico={...polity,properties:{OBJECTID:2,Year:year,Type:"POLITY",Name:"Mexico"},geometry:{type:"Polygon",coordinates:[[[-110,20],[-110,30],[-97,30],[-97,20],[-110,20]]]}};
 return {type:"FeatureCollection",features:[polity,mexico,...Array.from({length:count-2},(_,i)=>({...polity,properties:{OBJECTID:i+3,Year:year,Type:"OTHER",Name:"fixture"}}))]};
}
async function mockSources(page:Page){
 await page.route("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json",r=>r.fulfill({json:{type:"Topology",objects:{land:{type:"GeometryCollection",geometries:[{type:"Polygon",arcs:[[0]]}]}},arcs:[ring]}}));
 await page.route("**/ne_50m_geography_regions_polys.geojson",r=>r.fulfill({json:{type:"FeatureCollection",features:[]}}));
 await page.route("https://raw.githubusercontent.com/GlobalEnergyMonitor/**",r=>r.fulfill({status:503,body:"test offline"}));
 await page.route("**/data/cliopatria/*.geojson",r=>{
   const year=Number(r.request().url().match(/(\d{4})\.geojson/)?.[1]);
   const counts:Record<number,number>={1866:700,1868:684,1900:656,1905:657};
   return counts[year]?r.fulfill({json:snapshot(year,counts[year])}):r.fulfill({status:404});
 });
}
async function chooseHeadquarters(page:Page,city="Pittsburgh"){await expect(page.locator("#hqSelection")).toBeVisible();await page.locator("#hqCityList button").filter({hasText:city}).click();await expect(page.locator("#hqSelection")).toBeHidden();await expect(page.locator("#headquartersStatus")).toHaveText("Tu sede: "+city);}
test("GPU fallback, eight scenarios, historical panel, clock and save",async({page})=>{
 await mockSources(page);
 await page.goto("/?gpu=webgl");
 await page.getByRole("button",{name:"Nueva partida"}).click();
 await expect(page.locator("#scenarioGrid .scenario-card")).toHaveCount(8);
 await page.locator("#scenarioGrid .scenario-card").filter({hasText:"1866"}).click();
 await expect(page.locator("#introTitle")).toContainText("Los pioneros");
 await expect(page.locator("#introStatus")).toContainText("Mapa histórico preparado",{timeout:30000});
 await page.getByRole("button",{name:"Comenzar la partida"}).click();
 await expect(page.locator("#hqSelection")).toBeVisible();await expect(page.locator("main")).toHaveJSProperty("inert",true);await expect(page.locator("#hqCityList button")).toHaveCount(1);await expect(page.locator("#hqCityList")).not.toContainText("Monterrey");await chooseHeadquarters(page);await expect(page.locator("main")).toHaveJSProperty("inert",false);
 await expect(page.locator("#status")).toContainText("WebGL 2");
 await expect(page.locator("#year")).toHaveText("01/01/1866");
 await expect(page.locator("#mapCities .industrial-city:visible")).toHaveCount(1);
 await expect(page.locator("#mapCities .is-headquarters:visible")).toContainText("Pittsburgh");
 await expect(page.locator("#map")).toHaveAttribute("data-atlas-relief",/natural-earth|vector-fallback/);
 await page.locator("#atlasRelief").click();await expect(page.locator("#atlasRelief")).toHaveAttribute("aria-pressed","false");
 await page.locator("#atlasRelief").click();await expect(page.locator("#atlasRelief")).toHaveAttribute("aria-pressed","true");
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
 await page.locator("#loadGame").click();await expect(page.locator("#year")).toHaveText(date!);await expect(page.locator("#headquartersStatus")).toHaveText("Tu sede: Pittsburgh");await expect(page.locator("#hqSelection")).toBeHidden();
 await page.locator("#openMenu").click();await page.locator("#newGame").click();
 page.once("dialog",d=>d.accept());await page.locator("#scenarioGrid .scenario-card").filter({hasText:"1900"}).click();
 await expect(page.locator("#introStatus")).toContainText("Mapa histórico preparado",{timeout:30000});
 await page.locator("#beginScenario").click();await expect(page.locator("#hqCityList button")).toHaveCount(2);await chooseHeadquarters(page,"Monterrey");await expect(page.locator("#year")).toHaveText("01/01/1900");await expect(page.locator("#mapCities .is-headquarters:visible")).toContainText("Monterrey");
});

test("automatic fallback with no WebGPU adapter",async({page})=>{
 await mockSources(page);
 await page.addInitScript(()=>Object.defineProperty(navigator,"gpu",{value:undefined,configurable:true}));
 await page.goto("/");
 await page.locator("#newGame").click();await page.locator("#scenarioGrid .scenario-card").filter({hasText:"1866"}).click();
 await expect(page.locator("#introStatus")).toContainText("Mapa histórico preparado",{timeout:30000});
 await page.locator("#beginScenario").click();await chooseHeadquarters(page);await expect(page.locator("#status")).toContainText("WebGL 2");
});
test("default GPU backend initializes",async({page})=>{
 await mockSources(page);await page.goto("/");
 await page.locator("#newGame").click();await page.locator("#scenarioGrid .scenario-card").filter({hasText:"1866"}).click();
 await expect(page.locator("#introStatus")).toContainText("Mapa histórico preparado",{timeout:30000});
 await page.locator("#beginScenario").click();await chooseHeadquarters(page);
 await expect(page.locator("#status")).toHaveText(/Motor (WebGPU|WebGL 2) · listo/);
 console.log("CRUDO_DEFAULT_BACKEND="+await page.locator("#status").textContent());
 await page.screenshot({path:"test-results/world-default.png"});
});


test("development date selector jumps forward and backward without advancing the clock",async({page})=>{
 await mockSources(page);await page.goto("/?gpu=webgl");
 await page.locator("#newGame").click();await page.locator("#scenarioGrid .scenario-card").filter({hasText:"1866"}).click();
 await expect(page.locator("#introStatus")).toContainText("Mapa histórico preparado",{timeout:30000});
 await page.locator("#beginScenario").click();await chooseHeadquarters(page);
 const open=page.locator("#devDateOpen"),dialog=page.locator("#devDateDialog"),input=page.locator("#devDateInput");
 await open.click();await expect(dialog).toBeVisible();await expect(input).toHaveValue("1866-01-01");
 await expect(input).toHaveAttribute("min","1866-01-01");await expect(input).toHaveAttribute("max","2024-12-31");
 await input.fill("1900-06-15");await page.locator("#devDateApply").click();
 await expect(dialog).toBeHidden();await expect(page.locator("#year")).toHaveText("15/06/1900");
 await expect(page.locator("#borderYear")).toContainText("Mapa histórico de 1900",{timeout:30000});
 await expect(page.locator("#mapCities .industrial-city:visible").filter({hasText:"Monterrey"})).toBeVisible();
 await expect(page.locator("#pause")).toHaveAttribute("aria-pressed","true");
 await expect(page.locator("#mapCities .is-headquarters:visible")).toContainText("Pittsburgh");
 await open.click();await input.fill("1901-02-03");await page.locator("#devDateApply").click();
 await expect(page.locator("#year")).toHaveText("03/02/1901");await expect(page.locator("#borderYear")).toContainText("1900");
 await open.click();await input.fill("1866-01-01");await page.locator("#devDateApply").click();
 await expect(page.locator("#year")).toHaveText("01/01/1866");
 await expect(page.locator("#borderYear")).toContainText("Mapa histórico de 1866",{timeout:30000});
 await open.click();await input.fill("1900-01-01");await page.keyboard.press("Escape");await expect(dialog).toBeHidden();
 await expect(page.locator("#startMenu")).toBeHidden();await expect(page.locator("#year")).toHaveText("01/01/1866");
 await open.click();await input.fill("2025-01-01");await page.locator("#devDateApply").click();
 await expect(dialog).toBeVisible();await page.locator("#devDateCancel").click();
 await expect(page.locator("#year")).toHaveText("01/01/1866");
});
