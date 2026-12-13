import type { CareGuideEntry } from '../types';

export const CARE_GUIDES: CareGuideEntry[] = [
  {
    id: 'guide-aloe-vera',
    name: 'Aloe Vera',
    scientificName: 'Aloe barbadensis miller',
    category: 'Succulents',
    photoUrl: '/src/assets/images/plant_aloe_vera_1795784976699.jpg',
    description:
      'A hardy, medicinal desert succulent prized for its thick, gel-filled rosettes and low-maintenance indoor adaptability.',
    wateringSummary:
      'Water deeply only when the top 2–3 inches of potting mix are completely dry, typically every 10–14 days indoors.',
    recommendedWateringDays: 12,
    sunlight: 'Bright indirect light to gentle morning direct sun (4–6 hours daily).',
    soil: 'Fast-draining cactus and succulent mix blended with coarse perlite or pumice.',
    fertilizer: 'Diluted balanced liquid succulent fertilizer once a month during spring and summer.',
    recommendedFertilizerDays: 30,
    commonMistakes: [
      'Overwatering in pots without drainage holes, causing soft, translucent root rot.',
      'Placing in sudden harsh afternoon sun after low-light storage, leading to brown sunburn.',
      'Using dense, moisture-retentive garden soil instead of gritty succulent mix.',
    ],
    beginnerTips: [
      'Always feel deep into the pot before watering—Aloe stores ample moisture in its leaves.',
      'Terracotta pots help excess moisture evaporate quickly between waterings.',
      'Thin, curling leaf tips indicate thirst, while mushy yellowing leaves mean excess water.',
    ],
  },
  {
    id: 'guide-money-plant',
    name: 'Money Plant (Golden Pothos)',
    scientificName: 'Epipremnum aureum',
    category: 'Indoor plants',
    photoUrl: '/src/assets/images/plant_money_plant_1795784977482.jpg',
    description:
      'An adaptable trailing vine with heart-shaped marbled leaves that thrives on shelves, moss poles, and bright desks.',
    wateringSummary:
      'Water thoroughly once the top 1–2 inches of soil feel dry, roughly every 5–7 days depending on humidity.',
    recommendedWateringDays: 6,
    sunlight: 'Bright to medium indirect light; tolerates lower light with slower variegation.',
    soil: 'Well-aerated indoor potting mix with peat, coco coir, and 20% perlite.',
    fertilizer: 'Balanced houseplant liquid feed every 3–4 weeks throughout spring and summer.',
    recommendedFertilizerDays: 28,
    commonMistakes: [
      'Leaving the pot sitting in saucer water, which suffocates roots and triggers yellowing leaves.',
      'Exposing foliage to cold drafts or direct scorching midday sun through south windows.',
      'Never pruning leggy vines, leaving bare stems near the base.',
    ],
    beginnerTips: [
      'Slightly drooping leaves are an easy natural signal that the plant is ready for water.',
      'Trimming just below a brown node encourages fuller branching and gives easy stem cuttings.',
      'Wipe dust off glossy leaves monthly with a damp cloth to keep photosynthesis efficient.',
    ],
  },
  {
    id: 'guide-snake-plant',
    name: 'Snake Plant',
    scientificName: 'Dracaena trifasciata',
    category: 'Indoor plants',
    photoUrl: '/src/assets/images/plant_snake_plant_1795784978582.jpg',
    description:
      'An architectural, upright foliage plant known for stiff variegated blades and exceptional tolerance to missed waterings.',
    wateringSummary:
      'Allow soil to dry out nearly completely between soakings—usually every 12–18 days indoors and even less in winter.',
    recommendedWateringDays: 14,
    sunlight: 'Adaptable from low indoor corners to bright indirect sunlight.',
    soil: 'Porous, sandy cactus or indoor mix with strong drainage.',
    fertilizer: 'Light half-strength houseplant fertilizer every 6–8 weeks during active warm months.',
    recommendedFertilizerDays: 45,
    commonMistakes: [
      'Watering on a strict weekly schedule during cool winter months.',
      'Pouring water directly into the center leaf crown, which can trap moisture and cause rot.',
      'Potting into an oversized container that holds wet soil around shallow roots.',
    ],
    beginnerTips: [
      'Water around the rim of the soil rather than into the rosette base.',
      'When in doubt, wait three more days before watering a Snake Plant.',
      'Rotate the pot a quarter turn every few weeks so upright blades grow straight.',
    ],
  },
  {
    id: 'guide-peace-lily',
    name: 'Peace Lily',
    scientificName: 'Spathiphyllum wallisii',
    category: 'Flowering plants',
    photoUrl: '/src/assets/images/plant_peace_lily_1795784978158.jpg',
    description:
      'An elegant tropical indoor bloomer featuring deep glossy foliage and crisp white spathe flowers.',
    wateringSummary:
      'Keep soil lightly moist without waterlogging; typically needs watering every 4–6 days when the top inch dries.',
    recommendedWateringDays: 5,
    sunlight: 'Medium to bright indirect light; filtered morning light supports steady blooming.',
    soil: 'Rich, moisture-retentive yet airy indoor mix with bark and perlite.',
    fertilizer: 'Gentle flowering houseplant fertilizer every 4 weeks in spring and summer.',
    recommendedFertilizerDays: 28,
    commonMistakes: [
      'Using heavily chlorinated tap water straight from the faucet, causing brown leaf tips.',
      'Letting soil remain bone dry repeatedly, which stresses flower buds.',
      'Exposing leaves to direct hot sunlight that bleaches and scorches foliage.',
    ],
    beginnerTips: [
      'Peace Lilies dramatically droop when thirsty and perk back up within hours of watering.',
      'Let tap water sit overnight or use filtered water to minimize tip browning.',
      'Snip spent greening flower stalks cleanly at the base to direct energy into new blooms.',
    ],
  },
  {
    id: 'guide-rose',
    name: 'Garden Rose',
    scientificName: 'Rosa hybrida',
    category: 'Flowering plants',
    photoUrl: '/src/assets/images/plant_rose_1795784978810.jpg',
    description:
      'A classic sun-loving flowering shrub prized for layered fragrant petals, seasonal flushes, and lush serrated foliage.',
    wateringSummary:
      'Water deeply at the root zone every 2–4 days during warm weather so moisture reaches lower roots.',
    recommendedWateringDays: 3,
    sunlight: 'Full sun (minimum 6 hours of direct morning and midday sunlight).',
    soil: 'Loamy, nutrient-rich, slightly acidic soil (pH 6.0–6.5) with compost and good drainage.',
    fertilizer: 'Balanced rose feed or slow-release organic bloom fertilizer every 2–3 weeks in growing season.',
    recommendedFertilizerDays: 18,
    commonMistakes: [
      'Overhead watering in the evening, which leaves foliage wet overnight and encourages black spot.',
      'Planting in deep shade, resulting in weak stems and very few flower buds.',
      'Skipping deadheading of faded blooms, slowing down the next flowering cycle.',
    ],
    beginnerTips: [
      'Always water directly at the soil line in the morning rather than splashing leaves.',
      'Mulch the top of the pot or bed with compost or bark to keep roots cool and evenly moist.',
      'Deadhead spent roses down to the first five-leaflet stem to stimulate fresh buds.',
    ],
  },
  {
    id: 'guide-tulsi',
    name: 'Tulsi (Holy Basil)',
    scientificName: 'Ocimum tenuiflorum',
    category: 'Herbs',
    photoUrl: '/src/assets/images/plant_tulsi_1795784978727.jpg',
    description:
      'An aromatic medicinal herb cherished for fragrant green or purple-tinted leaves and vigorous bushy growth.',
    wateringSummary:
      'Check daily in warm sun and water whenever the topsoil feels dry to touch, usually every 2–3 days.',
    recommendedWateringDays: 2,
    sunlight: 'Full sun to bright sunlit balcony/window (5–6+ hours daily).',
    soil: 'Fertile, light loamy potting mix enriched with vermicompost and perlite.',
    fertilizer: 'Organic compost tea or mild nitrogen-rich herb feed every 3 weeks.',
    recommendedFertilizerDays: 21,
    commonMistakes: [
      'Allowing heavy seed spikes to mature unchecked, which makes the plant woody and slows leaf growth.',
      'Keeping Tulsi in dark indoor rooms with stagnant air.',
      'Cold frost exposure or soggy winter pots that rot fine roots.',
    ],
    beginnerTips: [
      'Pinch off emerging flower tips regularly to keep foliage dense, tender, and bushy.',
      'Morning sunlight produces the strongest essential oil aroma in the leaves.',
      'Provide a breathable clay pot with unobstructed drainage holes.',
    ],
  },
  {
    id: 'guide-spider-plant',
    name: 'Spider Plant',
    scientificName: 'Chlorophytum comosum',
    category: 'Indoor plants',
    photoUrl: '/src/assets/images/plant_spider_plant_1795784980042.jpg',
    description:
      'A cheerful, resilient indoor plant with arching variegated ribbons and cascading baby plantlets ("spiderettes").',
    wateringSummary:
      'Water moderately when the top 1–2 inches of soil dry out, typically every 6–8 days.',
    recommendedWateringDays: 7,
    sunlight: 'Bright to moderate indirect sunlight; avoid harsh direct summer glare.',
    soil: 'Loose, neutral all-purpose potting soil with good aeration.',
    fertilizer: 'Light liquid houseplant fertilizer once every 3–4 weeks in spring and summer.',
    recommendedFertilizerDays: 28,
    commonMistakes: [
      'High fluoride or salt buildup in tap water leading to dry brown leaf tips.',
      'Allowing fleshy tuberous roots to sit in saturated mud.',
      'Keeping the plant in deep darkness where variegation fades.',
    ],
    beginnerTips: [
      'You can root baby plantlets in small pots of moist mix while still attached to the mother stem.',
      'Trim brown tips cleanly at a slight angle matching the natural leaf point.',
      'Repot only when thick white roots start pushing the soil above the pot rim.',
    ],
  },
  {
    id: 'guide-cherry-tomato',
    name: 'Cherry Tomato',
    scientificName: 'Solanum lycopersicum var. cerasiforme',
    category: 'Vegetables',
    photoUrl: '/src/assets/images/plant_tulsi_1795784978727.jpg',
    description:
      'A high-yield balcony and garden vegetable producing sweet clusters of fruit when given consistent sun, stakes, and moisture.',
    wateringSummary:
      'Water deeply and consistently every 1–2 days in warm weather so soil stays evenly moist without swings.',
    recommendedWateringDays: 2,
    sunlight: 'Full sun (6–8+ hours of direct outdoor sunlight daily).',
    soil: 'Deep, compost-rich vegetable potting mix with balanced drainage.',
    fertilizer: 'Tomato or calcium-rich organic vegetable feed every 14 days once flowering begins.',
    recommendedFertilizerDays: 14,
    commonMistakes: [
      'Irregular watering (dry then flooded), causing cracked fruit skins and blossom-end rot.',
      'Using a container smaller than 12 inches deep, limiting root stability.',
      'Forgetting stakes or cages before stems heavy with fruit snap.',
    ],
    beginnerTips: [
      'Water consistently at the base in the morning to avoid splashing soil onto lower leaves.',
      'Prune lower yellow leaves touching soil to improve airflow.',
      'Gently tap flowering trusses on calm balconies to assist pollination.',
    ],
  },
  {
    id: 'guide-dwarf-lemon',
    name: 'Dwarf Meyer Lemon Tree',
    scientificName: 'Citrus × meyeri',
    category: 'Trees',
    photoUrl: '/src/assets/images/plant_rose_1795784978810.jpg',
    description:
      'A compact fruiting patio tree offering fragrant white blossoms and bright thin-skinned lemons in containers.',
    wateringSummary:
      'Water deeply when the top 2 inches feel dry, roughly every 4–6 days in warm weather.',
    recommendedWateringDays: 5,
    sunlight: 'Full sun (6–8 hours direct sun) in warm months; bright sunny window indoors in winter.',
    soil: 'Slightly acidic, sandy citrus potting mix that drains swiftly.',
    fertilizer: 'Citrus-specific fertilizer with iron, zinc, and magnesium every 3–4 weeks in spring and summer.',
    recommendedFertilizerDays: 25,
    commonMistakes: [
      'Soggy winter soil in cool indoor rooms, quickly causing leaf drop.',
      'Neglecting micronutrients like iron and magnesium, resulting in pale veined leaves.',
      'Sudden dramatic shifts from dark indoor rooms to intense noon sun.',
    ],
    beginnerTips: [
      'Choose a pot with multiple drainage holes and elevate it slightly on pot feet.',
      'Mist foliage lightly indoors during dry heated winters to deter spider mites.',
      'Support young branches gently when heavy fruit develops.',
    ],
  },
];
