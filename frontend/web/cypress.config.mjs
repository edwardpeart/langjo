import { defineConfig } from "cypress"

export default defineConfig({
  e2e: {
    baseUrl: process.env.CYPRESS_BASE_URL ?? "http://localhost:5175",
    specPattern: "cypress/e2e/**/*.cy.js",
    supportFile: false,
  },
  expose: {
    apiUrl: process.env.CYPRESS_API_URL ?? "http://localhost:8002",
  },
  video: false,
})