const apiUrl = Cypress.expose("apiUrl")
const password = "langjo-e2e-password"

function uniqueUser() {
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`
  return {
    username: `e2e-${suffix}`,
    email: `e2e-${suffix}@example.com`,
    password,
  }
}

describe("Langjo auth and journal flows", () => {
  it("redirects unauthenticated dashboard visits to login", () => {
    cy.visit("/dashboard")
    cy.location("pathname").should("eq", "/login")
  })

  it("logs in an existing user and loads dashboard stats", () => {
    const user = uniqueUser()
    cy.request("POST", `${apiUrl}/auth/signup`, user)

    cy.visit("/login")
    cy.get('[data-cy="login-email"]').type(user.email)
    cy.get('[data-cy="login-password"]').type(user.password)
    cy.get('[data-cy="login-submit"]').click()

    cy.location("pathname").should("eq", "/dashboard")
    cy.get('[data-cy="stat-total-entries"]').should("have.text", "0")
    cy.get('[data-cy="stat-total-vocab"]').should("have.text", "0")
  })

  it("signs up, saves a journal entry, and reopens it after reload", () => {
    const user = uniqueUser()
    const body = "今日は晴れていて、いい天気だ。"

    cy.visit("/signup")
    cy.get('[data-cy="signup-username"]').type(user.username)
    cy.get('[data-cy="signup-email"]').type(user.email)
    cy.get('[data-cy="signup-password"]').type(user.password)
    cy.get('[data-cy="signup-confirm-password"]').type(user.password)
    cy.get('[data-cy="signup-submit"]').click()

    cy.location("pathname").should("eq", "/dashboard")
    cy.intercept("POST", "**/entries").as("createEntry")
    cy.on("window:alert", (message) => {
      expect(message).to.match(/^New vocabulary added: \d+$/)
    })

    cy.get('[data-cy="entry-editor"]').type(body)
    cy.get('[data-cy="save-entry"]').click()
    cy.wait("@createEntry").then(({ response }) => {
      expect(response.statusCode).to.eq(200)
      expect(response.body.newWordsAdded).to.be.a("number")
    })

    cy.intercept("GET", "**/entries/tree").as("loadEntryTree")
    cy.reload()
    cy.wait("@loadEntryTree").then(({ response }) => {
      const [year] = response.body.tree
      const [month] = year.children
      const entry = month.children[0]

      cy.contains("button", year.title).click()
      cy.contains("button", month.title).click()
      cy.get(`[data-entry-id="${entry.id}"]`).click()
    })

    cy.contains("p", body).should("be.visible")
    cy.get('[data-cy="stat-total-entries"]').should("have.text", "1")
    cy.get('[data-cy="stat-total-vocab"]').should(($value) => {
      expect(Number($value.text())).to.be.greaterThan(0)
    })
  })
})