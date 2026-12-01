import {defineConfig} from "@playwright/test";
export default defineConfig({
  testDir:"./tests/browser", timeout:45000, fullyParallel:false, workers:1,
  use:{baseURL:"http://127.0.0.1:4173",browserName:"chromium",headless:true,
    launchOptions:{args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}},
  webServer:{command:"npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",url:"http://127.0.0.1:4173",reuseExistingServer:false,timeout:30000}
});
