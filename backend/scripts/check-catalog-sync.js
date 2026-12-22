import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const fixturePath = path.resolve(__dirname, '../data/simulation-fixtures.json')
const cataloguePath = path.resolve(__dirname, '../../frontend/src/data/catalogue.js')

const fixtures = JSON.parse(fs.readFileSync(fixturePath, 'utf8'))
const catalogue = await import(pathToFileURL(cataloguePath).href)

const fixtureRestaurants = fixtures.restaurants || []
const catalogueRestaurants = catalogue.restaurants || []

const fixtureMap = new Map(fixtureRestaurants.map((r) => [String(r.restaurantId), r]))
const catalogueMap = new Map(catalogueRestaurants.map((r) => [String(r.id || r.restaurantId), r]))

const onlyInFixtures = [...fixtureMap.keys()].filter((id) => !catalogueMap.has(id))
const onlyInCatalogue = [...catalogueMap.keys()].filter((id) => !fixtureMap.has(id))
const priceMismatches = []
const dishCountDiffs = []

for (const [id, fRest] of fixtureMap.entries()) {
  const cRest = catalogueMap.get(id)
  if (!cRest) continue
  const fItems = fRest.menu?.items || []
  const cItems = cRest.menu || []
  if (fItems.length !== cItems.length) {
    dishCountDiffs.push({ restaurantId: id, name: fRest.name, fixtures: fItems.length, catalogue: cItems.length })
  }
  const cItemByName = new Map(cItems.map((i) => [String(i.name).toLowerCase(), i]))
  for (const fItem of fItems) {
    const cItem = cItemByName.get(String(fItem.name).toLowerCase())
    if (cItem && Number(cItem.price) !== Number(fItem.price)) {
      priceMismatches.push({
        restaurant: fRest.name,
        item: fItem.name,
        fixturePrice: Number(fItem.price),
        cataloguePrice: Number(cItem.price)
      })
    }
  }
}

console.log('Catalog Sync Check (read-only)')
console.log(`- simulation-fixtures.json: ${fixtureRestaurants.length} restaurants, ${fixtureRestaurants.reduce((s, r) => s + (r.menu?.items?.length || 0), 0)} dishes`)
console.log(`- frontend catalogue.js:    ${catalogueRestaurants.length} restaurants, ${catalogueRestaurants.reduce((s, r) => s + (r.menu?.length || 0), 0)} dishes`)
console.log(`- Only in fixtures:  ${onlyInFixtures.length}${onlyInFixtures.length ? ` (${onlyInFixtures.join(', ')})` : ''}`)
console.log(`- Only in catalogue: ${onlyInCatalogue.length}${onlyInCatalogue.length ? ` (${onlyInCatalogue.join(', ')})` : ''}`)
console.log(`- Dish count diffs:  ${dishCountDiffs.length}`)
console.log(`- Price mismatches:  ${priceMismatches.length}`)
if (priceMismatches.length) {
  console.log('Sample price mismatches:', priceMismatches.slice(0, 10))
}
