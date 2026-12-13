import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { CARE_GUIDES } from '../data/careGuides';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import type {
  CareGuideEntry,
  CareLog,
  CareSource,
  CareStatus,
  CareTask,
  CareTaskType,
  DatabaseState,
  GrowthEntry,
  Plant,
  PlantCategory,
} from '../types';
import { addDaysToDateString, toLocalDateString } from '../utils/dates';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampStr(value: string | undefined | null, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

function cleanStringList(items: string[] | undefined, maxItems: number): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((s) => String(s ?? '').trim().slice(0, 500))
    .filter(Boolean)
    .slice(0, maxItems);
}

function cleanSources(sources: CareSource[] | undefined, maxItems = 8): CareSource[] {
  if (!Array.isArray(sources)) return [];
  return sources
    .filter((s) => s && typeof s.uri === 'string' && /^https?:\/\//i.test(s.uri))
    .map((s) => ({
      title: clampStr(s.title || s.uri, 200) || 'Reference',
      uri: clampStr(s.uri, 1000),
    }))
    .slice(0, maxItems);
}

function getStarterPlantsAndTasks(uid: string): {
  plants: Array<Plant & { ownerId: string }>;
  tasks: Array<CareTask & { ownerId: string }>;
} {
  const today = toLocalDateString();
  const daysAgo = (n: number): string => addDaysToDateString(today, -n);
  const daysFromNow = (n: number): string => addDaysToDateString(today, n);
  const isoDaysAgo = (n: number, hour = 9): string => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    d.setHours(hour, 15, 0, 0);
    return d.toISOString();
  };

  const plants: Array<Plant & { ownerId: string }> = [
    {
      id: 'plant-peace-lily',
      ownerId: uid,
      name: 'Peace Lily',
      scientificName: 'Spathiphyllum wallisii',
      category: 'Flowering plants',
      photoUrl: '/src/assets/images/plant_peace_lily_1795784978158.jpg',
      dateAdded: today,
      wateringFrequencyDays: 5,
      lastWateredDate: daysAgo(6),
      lastWateredTimestamp: isoDaysAgo(6, 8),
      nextWateringDate: daysAgo(1),
      sunlight: 'Medium to bright indirect light',
      soilType: 'Rich airy indoor potting mix with perlite',
      fertilizerFrequencyDays: 28,
      notes: 'Use filtered or overnight-rested water to keep leaf tips crisp.',
      wateringGuidance: 'Keep soil lightly moist without waterlogging; water when the top inch dries.',
      fertilizerGuidance: 'Gentle flowering houseplant fertilizer every 4 weeks in spring and summer.',
      temperaturePreference: '18–27°C (65–80°F); protect from cold drafts.',
      humidityPreference: '50–70% moderate to high indoor humidity.',
      careInstructions: 'Place in bright filtered light away from harsh midday glare and flush salts periodically.',
      commonProblems: [
        'Brown leaf tips from heavily chlorinated or fluoridated tap water.',
        'Drooping stems when soil dries completely between waterings.',
      ],
      careTips: [
        'Snip spent green flower stalks cleanly at the base to encourage fresh blooms.',
      ],
      careStatus: 'verified',
    },
    {
      id: 'plant-money-plant',
      ownerId: uid,
      name: 'Money Plant',
      scientificName: 'Epipremnum aureum',
      category: 'Indoor plants',
      photoUrl: '/src/assets/images/plant_money_plant_1795784977482.jpg',
      dateAdded: today,
      wateringFrequencyDays: 6,
      lastWateredDate: daysAgo(6),
      lastWateredTimestamp: isoDaysAgo(6, 9),
      nextWateringDate: today,
      sunlight: 'Bright indirect light',
      soilType: 'Well-draining coco coir and perlite mix',
      fertilizerFrequencyDays: 28,
      notes: 'Trailing vines on living room shelf; wipe leaves monthly.',
      wateringGuidance: 'Water thoroughly once the top 1–2 inches of soil feel dry.',
      fertilizerGuidance: 'Balanced liquid houseplant feed every 3–4 weeks during spring and summer.',
      temperaturePreference: '18–29°C (65–85°F).',
      humidityPreference: '40–60% average household humidity.',
      careInstructions: 'Provide indirect light for variegated leaves and trim leggy stems above leaf nodes.',
      commonProblems: [
        'Yellowing lower leaves from soggy saucers or poor pot drainage.',
      ],
      careTips: [
        'Wipe dust off glossy leaves monthly with a damp cloth.',
      ],
      careStatus: 'verified',
    },
    {
      id: 'plant-tulsi',
      ownerId: uid,
      name: 'Tulsi',
      scientificName: 'Ocimum tenuiflorum',
      category: 'Herbs',
      photoUrl: '/src/assets/images/plant_tulsi_1795784978727.jpg',
      dateAdded: today,
      wateringFrequencyDays: 2,
      lastWateredDate: daysAgo(2),
      lastWateredTimestamp: isoDaysAgo(2, 7),
      nextWateringDate: today,
      sunlight: 'Full morning sunlight (5+ hrs)',
      soilType: 'Fertile loamy herb mix with vermicompost',
      fertilizerFrequencyDays: 21,
      notes: 'Pinch emerging flower spikes weekly to keep foliage dense.',
      wateringGuidance: 'Keep topsoil evenly moist; water when the top half-inch dries in warm weather.',
      fertilizerGuidance: 'Feed with mild organic compost or liquid herb nutrition every 3 weeks.',
      temperaturePreference: '20–32°C (68–90°F); sensitive to frost.',
      humidityPreference: '45–65% with good airflow.',
      careInstructions: 'Give steady morning sunshine and pinch flower buds regularly to encourage bushy leaf growth.',
      commonProblems: [
        'Woody, sparse stems if flower spikes are allowed to mature unpruned.',
      ],
      careTips: [
        'Harvest top leaf pairs regularly to stimulate branching.',
      ],
      careStatus: 'verified',
    },
    {
      id: 'plant-rose',
      ownerId: uid,
      name: 'Garden Rose',
      scientificName: 'Rosa hybrida',
      category: 'Flowering plants',
      photoUrl: '/src/assets/images/plant_rose_1795784978810.jpg',
      dateAdded: today,
      wateringFrequencyDays: 3,
      lastWateredDate: daysAgo(1),
      lastWateredTimestamp: isoDaysAgo(1, 8),
      nextWateringDate: daysFromNow(2),
      sunlight: 'Full sun (6+ hrs direct)',
      soilType: 'Compost-enriched loamy rose soil',
      fertilizerFrequencyDays: 18,
      notes: 'Water deeply at soil base in the morning; deadhead spent blooms.',
      wateringGuidance: 'Water deeply at the base of the plant every 2–4 days during warm weather.',
      fertilizerGuidance: 'Apply balanced rose feed or compost tea every 2–3 weeks during bloom cycles.',
      temperaturePreference: '15–28°C (60–82°F).',
      humidityPreference: '40–60% with brisk air circulation.',
      careInstructions: 'Water early in the day at soil level, keep foliage dry, and prune spent flowers.',
      commonProblems: [
        'Powdery mildew and black spot when leaves stay wet overnight.',
      ],
      careTips: [
        'Mulch lightly around roots to stabilize soil moisture.',
      ],
      careStatus: 'verified',
    },
    {
      id: 'plant-spider-plant',
      ownerId: uid,
      name: 'Spider Plant',
      scientificName: 'Chlorophytum comosum',
      category: 'Indoor plants',
      photoUrl: '/src/assets/images/plant_spider_plant_1795784980042.jpg',
      dateAdded: today,
      wateringFrequencyDays: 7,
      lastWateredDate: daysAgo(4),
      lastWateredTimestamp: isoDaysAgo(4, 10),
      nextWateringDate: daysFromNow(3),
      sunlight: 'Bright to moderate indirect light',
      soilType: 'Loose all-purpose potting mix',
      fertilizerFrequencyDays: 28,
      notes: 'Producing healthy baby spiderettes along arched runners.',
      wateringGuidance: 'Water when the top 1–2 inches of soil dry out; avoid soggy roots.',
      fertilizerGuidance: 'Diluted balanced houseplant feed monthly during spring and summer.',
      temperaturePreference: '16–26°C (60–78°F).',
      humidityPreference: '40–60% moderate humidity.',
      careInstructions: 'Use rainwater or filtered water where tap mineral content is high.',
      commonProblems: [
        'Brown leaf tips triggered by fluoride or mineral buildup in tap water.',
      ],
      careTips: [
        'Root hanging plantlets in water or moist mix once small root nubs appear.',
      ],
      careStatus: 'verified',
    },
    {
      id: 'plant-aloe-vera',
      ownerId: uid,
      name: 'Aloe Vera',
      scientificName: 'Aloe barbadensis miller',
      category: 'Succulents',
      photoUrl: '/src/assets/images/plant_aloe_vera_1795784976699.jpg',
      dateAdded: today,
      wateringFrequencyDays: 12,
      lastWateredDate: daysAgo(7),
      lastWateredTimestamp: isoDaysAgo(7, 11),
      nextWateringDate: daysFromNow(5),
      sunlight: 'Bright sunny windowsill',
      soilType: 'Gritty cactus and succulent mix',
      fertilizerFrequencyDays: 30,
      notes: 'Allow top 2–3 inches to dry completely before watering.',
      wateringGuidance: 'Soak thoroughly only when the soil is dry 2–3 inches deep.',
      fertilizerGuidance: 'Light diluted succulent fertilizer monthly during spring and summer.',
      temperaturePreference: '18–27°C (65–80°F); protect below 10°C.',
      humidityPreference: '30–50% dry indoor air.',
      careInstructions: 'Plant in unglazed terracotta with drainage holes and bright indirect to gentle morning light.',
      commonProblems: [
        'Soft translucent leaves caused by frequent watering or poor drainage.',
      ],
      careTips: [
        'Acclimate gradually before placing in stronger sunlight to prevent leaf browning.',
      ],
      careStatus: 'verified',
    },
    {
      id: 'plant-snake-plant',
      ownerId: uid,
      name: 'Snake Plant',
      scientificName: 'Dracaena trifasciata',
      category: 'Indoor plants',
      photoUrl: '/src/assets/images/plant_snake_plant_1795784978582.jpg',
      dateAdded: today,
      wateringFrequencyDays: 14,
      lastWateredDate: daysAgo(6),
      lastWateredTimestamp: isoDaysAgo(6, 17),
      nextWateringDate: daysFromNow(8),
      sunlight: 'Low to bright indirect light',
      soilType: 'Sandy, fast-draining potting blend',
      fertilizerFrequencyDays: 45,
      notes: 'Water sparingly around the pot rim; keep leaves dry at crown.',
      wateringGuidance: 'Allow soil to dry out nearly completely between waterings.',
      fertilizerGuidance: 'Half-strength balanced liquid feed every 6–8 weeks in warm months.',
      temperaturePreference: '16–29°C (60–85°F).',
      humidityPreference: '30–50% low to moderate indoor humidity.',
      careInstructions: 'Water around the rim rather than the leaf center and reduce watering sharply in winter.',
      commonProblems: [
        'Crown rot from water pooling inside the center leaf rosette.',
      ],
      careTips: [
        'Rotate the pot occasionally so upright blades grow symmetrically.',
      ],
      careStatus: 'verified',
    },
  ];

  const tasks: Array<CareTask & { ownerId: string }> = [
    {
      id: 'task-tulsi-prune',
      ownerId: uid,
      plantId: 'plant-tulsi',
      type: 'Pruning',
      dueDate: today,
      recurrenceDays: 10,
      notes: 'Pinch top seed buds to encourage fuller side branching.',
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'task-rose-fert',
      ownerId: uid,
      plantId: 'plant-rose',
      type: 'Fertilizer application',
      dueDate: daysFromNow(1),
      recurrenceDays: 18,
      notes: 'Apply balanced organic rose bloom feed around root zone.',
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'task-money-fert',
      ownerId: uid,
      plantId: 'plant-money-plant',
      type: 'Fertilizer application',
      dueDate: daysFromNow(3),
      recurrenceDays: 28,
      notes: 'Half-strength liquid houseplant nutrition with morning watering.',
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    },
  ];

  return { plants, tasks };
}

export async function ensureUserGardenInitialized(user: User): Promise<void> {
  const uid = user.uid;
  const userRef = doc(db, 'users', uid);

  try {
    const snap = await getDoc(userRef);
    const email = clampStr(user.email || 'gardener@phytora.app', 254);

    if (!snap.exists()) {
      const batch = writeBatch(db);

      batch.set(userRef, {
        ownerId: uid,
        displayName: '',
        location: 'Home Garden',
        seeded: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'users', uid, 'private', 'info'), {
        ownerId: uid,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'users', uid, 'meta', 'notifications'), {
        ownerId: uid,
        readIds: [],
        updatedAt: serverTimestamp(),
      });

      const { plants, tasks } = getStarterPlantsAndTasks(uid);

      for (const plant of plants) {
        const plantRef = doc(db, 'users', uid, 'plants', plant.id);
        batch.set(plantRef, {
          ...plant,
          commonProblems: cleanStringList(plant.commonProblems, 10),
          careTips: cleanStringList(plant.careTips, 10),
          careSources: cleanSources(plant.careSources, 8),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const task of tasks) {
        const taskRef = doc(db, 'users', uid, 'careTasks', task.id);
        batch.set(taskRef, {
          ...task,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const guide of CARE_GUIDES) {
        const guideRef = doc(db, 'users', uid, 'careGuides', guide.id);
        batch.set(guideRef, {
          id: guide.id,
          ownerId: uid,
          name: clampStr(guide.name, 120),
          scientificName: clampStr(guide.scientificName, 160),
          category: guide.category,
          photoUrl: clampStr(guide.photoUrl, 350000),
          description: clampStr(guide.description, 2000),
          wateringSummary: clampStr(guide.wateringSummary, 1000),
          recommendedWateringDays: Math.max(1, Math.min(365, guide.recommendedWateringDays)),
          sunlight: clampStr(guide.sunlight, 400),
          soil: clampStr(guide.soil, 400),
          fertilizer: clampStr(guide.fertilizer, 500),
          recommendedFertilizerDays: Math.max(1, Math.min(365, guide.recommendedFertilizerDays)),
          commonMistakes: cleanStringList(guide.commonMistakes, 12),
          beginnerTips: cleanStringList(guide.beginnerTips, 12),
          careStatus: 'verified' as CareStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
    } else {
      const privRef = doc(db, 'users', uid, 'private', 'info');
      const privSnap = await getDoc(privRef);
      if (!privSnap.exists()) {
        await setDoc(privRef, {
          ownerId: uid,
          email,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export function subscribeToUserGarden(
  uid: string,
  onUpdate: (state: DatabaseState) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const current: DatabaseState = {
    profile: { name: '', location: 'Home Garden', seeded: true },
    plants: [],
    careTasks: [],
    careLogs: [],
    growthEntries: [],
    careGuides: [],
    readNotificationIds: [],
  };

  const ready = {
    profile: false,
    plants: false,
    tasks: false,
    logs: false,
    growth: false,
    guides: false,
    notifs: false,
  };

  const emitIfReady = () => {
    if (
      ready.profile &&
      ready.plants &&
      ready.tasks &&
      ready.logs &&
      ready.growth &&
      ready.guides &&
      ready.notifs
    ) {
      onUpdate({
        profile: { ...current.profile },
        plants: [...current.plants],
        careTasks: [...current.careTasks],
        careLogs: [...current.careLogs],
        growthEntries: [...current.growthEntries],
        careGuides: [...current.careGuides],
        readNotificationIds: [...current.readNotificationIds],
      });
    }
  };

  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          current.profile = {
            name: typeof d.displayName === 'string' ? d.displayName : '',
            location: typeof d.location === 'string' ? d.location : 'Home Garden',
            seeded: Boolean(d.seeded),
          };
        }
        ready.profile = true;
        emitIfReady();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        } catch (e) {
          onError(e instanceof Error ? e : new Error(String(e)));
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'plants'), where('ownerId', '==', uid)),
      (snap) => {
        current.plants = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: raw.id || d.id,
              ownerId: raw.ownerId,
              name: raw.name || '',
              scientificName: raw.scientificName || '',
              category: (raw.category || 'Indoor plants') as PlantCategory,
              photoUrl: raw.photoUrl || '',
              dateAdded: raw.dateAdded || toLocalDateString(),
              wateringFrequencyDays: Number(raw.wateringFrequencyDays) || 7,
              lastWateredDate: raw.lastWateredDate || toLocalDateString(),
              lastWateredTimestamp: raw.lastWateredTimestamp || '',
              nextWateringDate: raw.nextWateringDate || toLocalDateString(),
              sunlight: raw.sunlight || 'Bright indirect light',
              soilType: raw.soilType || 'Well-draining potting mix',
              fertilizerFrequencyDays: Number(raw.fertilizerFrequencyDays) || 30,
              notes: raw.notes || '',
              wateringGuidance: raw.wateringGuidance,
              fertilizerGuidance: raw.fertilizerGuidance,
              temperaturePreference: raw.temperaturePreference,
              humidityPreference: raw.humidityPreference,
              careInstructions: raw.careInstructions,
              commonProblems: Array.isArray(raw.commonProblems) ? raw.commonProblems : [],
              careTips: Array.isArray(raw.careTips) ? raw.careTips : [],
              careSources: Array.isArray(raw.careSources) ? raw.careSources : [],
              careStatus: raw.careStatus,
            } satisfies Plant;
          })
          .sort((a, b) => b.dateAdded.localeCompare(a.dateAdded) || a.name.localeCompare(b.name));
        ready.plants = true;
        emitIfReady();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/plants`);
        } catch (e) {
          onError(e instanceof Error ? e : new Error(String(e)));
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'careTasks'), where('ownerId', '==', uid)),
      (snap) => {
        current.careTasks = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: raw.id || d.id,
              ownerId: raw.ownerId,
              plantId: raw.plantId,
              type: raw.type as CareTaskType,
              dueDate: raw.dueDate,
              recurrenceDays: Number(raw.recurrenceDays) || 0,
              notes: raw.notes || '',
              completed: Boolean(raw.completed),
              completedAt: raw.completedAt ?? null,
              createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
            } satisfies CareTask;
          })
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
        ready.tasks = true;
        emitIfReady();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/careTasks`);
        } catch (e) {
          onError(e instanceof Error ? e : new Error(String(e)));
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'careLogs'), where('ownerId', '==', uid)),
      (snap) => {
        current.careLogs = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: raw.id || d.id,
              ownerId: raw.ownerId,
              plantId: raw.plantId,
              type: raw.type as CareTaskType,
              completedAt: raw.completedAt,
              completedDate: raw.completedDate,
              notes: raw.notes || '',
            } satisfies CareLog;
          })
          .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
        ready.logs = true;
        emitIfReady();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/careLogs`);
        } catch (e) {
          onError(e instanceof Error ? e : new Error(String(e)));
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'growthEntries'), where('ownerId', '==', uid)),
      (snap) => {
        current.growthEntries = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: raw.id || d.id,
              ownerId: raw.ownerId,
              plantId: raw.plantId,
              photoUrl: raw.photoUrl,
              date: raw.date,
              heightCm: typeof raw.heightCm === 'number' ? raw.heightCm : undefined,
              notes: raw.notes || '',
              createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
            } satisfies GrowthEntry;
          })
          .sort((a, b) => b.date.localeCompare(a.date));
        ready.growth = true;
        emitIfReady();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/growthEntries`);
        } catch (e) {
          onError(e instanceof Error ? e : new Error(String(e)));
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'careGuides'), where('ownerId', '==', uid)),
      (snap) => {
        current.careGuides = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: raw.id || d.id,
              ownerId: raw.ownerId,
              name: raw.name || '',
              scientificName: raw.scientificName || '',
              category: (raw.category || 'Indoor plants') as PlantCategory,
              photoUrl: raw.photoUrl || '',
              description: raw.description || '',
              wateringSummary: raw.wateringSummary || '',
              recommendedWateringDays: Number(raw.recommendedWateringDays) || 7,
              sunlight: raw.sunlight || '',
              soil: raw.soil || '',
              fertilizer: raw.fertilizer || '',
              recommendedFertilizerDays: Number(raw.recommendedFertilizerDays) || 30,
              temperaturePreference: raw.temperaturePreference,
              humidityPreference: raw.humidityPreference,
              careInstructions: raw.careInstructions,
              commonMistakes: Array.isArray(raw.commonMistakes) ? raw.commonMistakes : [],
              beginnerTips: Array.isArray(raw.beginnerTips) ? raw.beginnerTips : [],
              sources: Array.isArray(raw.sources) ? raw.sources : [],
              careStatus: raw.careStatus,
            } satisfies CareGuideEntry;
          })
          .sort((a, b) => a.name.localeCompare(b.name));
        ready.guides = true;
        emitIfReady();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/careGuides`);
        } catch (e) {
          onError(e instanceof Error ? e : new Error(String(e)));
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid, 'meta', 'notifications'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          current.readNotificationIds = Array.isArray(d.readIds) ? d.readIds : [];
        } else {
          current.readNotificationIds = [];
        }
        ready.notifs = true;
        emitIfReady();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${uid}/meta/notifications`);
        } catch (e) {
          onError(e instanceof Error ? e : new Error(String(e)));
        }
      }
    )
  );

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName?: string; location?: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) {
      payload.displayName = clampStr(updates.displayName, 60);
    }
    if (updates.location !== undefined) {
      payload.location = clampStr(updates.location, 80) || 'Home Garden';
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePlantRecord(
  uid: string,
  payload: Partial<Plant>,
  existingPlants: Plant[],
  existingCareGuides: CareGuideEntry[],
  existingId?: string
): Promise<void> {
  const cleanName = clampStr(payload.name, 120);
  if (!cleanName) {
    throw new Error('Plant name is required.');
  }

  // Prevent duplicate plant records by exact case-insensitive name match
  const normalized = cleanName.toLowerCase();
  const duplicate = existingPlants.find(
    (p) => p.id !== existingId && p.name.trim().toLowerCase() === normalized
  );
  if (duplicate) {
    throw new Error(
      `"${duplicate.name}" is already in your collection. Edit the existing plant or give this specimen a distinct name (e.g., "${cleanName} #2").`
    );
  }

  const today = toLocalDateString();
  const freq = Math.max(1, Math.min(365, Number(payload.wateringFrequencyDays) || 7));
  const fertFreq = Math.max(1, Math.min(365, Number(payload.fertilizerFrequencyDays) || 30));

  const optionalCareFields: Record<string, unknown> = {};
  if (payload.wateringGuidance !== undefined && payload.wateringGuidance.trim()) {
    optionalCareFields.wateringGuidance = clampStr(payload.wateringGuidance, 1000);
  }
  if (payload.fertilizerGuidance !== undefined && payload.fertilizerGuidance.trim()) {
    optionalCareFields.fertilizerGuidance = clampStr(payload.fertilizerGuidance, 1000);
  }
  if (payload.temperaturePreference !== undefined && payload.temperaturePreference.trim()) {
    optionalCareFields.temperaturePreference = clampStr(payload.temperaturePreference, 240);
  }
  if (payload.humidityPreference !== undefined && payload.humidityPreference.trim()) {
    optionalCareFields.humidityPreference = clampStr(payload.humidityPreference, 240);
  }
  if (payload.careInstructions !== undefined && payload.careInstructions.trim()) {
    optionalCareFields.careInstructions = clampStr(payload.careInstructions, 3000);
  }
  if (Array.isArray(payload.commonProblems) && payload.commonProblems.length > 0) {
    optionalCareFields.commonProblems = cleanStringList(payload.commonProblems, 10);
  }
  if (Array.isArray(payload.careTips) && payload.careTips.length > 0) {
    optionalCareFields.careTips = cleanStringList(payload.careTips, 10);
  }
  if (Array.isArray(payload.careSources) && payload.careSources.length > 0) {
    optionalCareFields.careSources = cleanSources(payload.careSources, 8);
  }
  if (payload.careStatus) {
    optionalCareFields.careStatus = payload.careStatus;
  }

  if (existingId) {
    const current = existingPlants.find((p) => p.id === existingId);
    if (!current) throw new Error('Plant not found.');

    let updatedNextWatering = payload.nextWateringDate || current.nextWateringDate;
    const updatedLastWatered = payload.lastWateredDate || current.lastWateredDate;
    if (
      payload.wateringFrequencyDays !== undefined &&
      payload.nextWateringDate === undefined &&
      freq !== current.wateringFrequencyDays
    ) {
      updatedNextWatering = addDaysToDateString(updatedLastWatered, freq);
    }

    const path = `users/${uid}/plants/${existingId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'plants', existingId), {
        name: cleanName,
        scientificName: clampStr(payload.scientificName ?? current.scientificName, 160),
        category: payload.category || current.category,
        photoUrl: clampStr(payload.photoUrl || current.photoUrl, 350000),
        dateAdded: payload.dateAdded || current.dateAdded,
        wateringFrequencyDays: freq,
        lastWateredDate: updatedLastWatered,
        lastWateredTimestamp: current.lastWateredTimestamp || new Date().toISOString(),
        nextWateringDate: updatedNextWatering,
        sunlight: clampStr(payload.sunlight ?? current.sunlight, 240),
        soilType: clampStr(payload.soilType ?? current.soilType, 240),
        fertilizerFrequencyDays: fertFreq,
        notes: clampStr(payload.notes ?? current.notes, 2000),
        ...optionalCareFields,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  const plantId = makeId('plant');
  const lastWatered = payload.lastWateredDate || today;
  const nextWatering = payload.nextWateringDate || addDaysToDateString(lastWatered, freq);
  const path = `users/${uid}/plants/${plantId}`;

  try {
    const batch = writeBatch(db);
    const plantRef = doc(db, 'users', uid, 'plants', plantId);
    batch.set(plantRef, {
      id: plantId,
      ownerId: uid,
      name: cleanName,
      scientificName: clampStr(payload.scientificName, 160),
      category: payload.category || 'Indoor plants',
      photoUrl: clampStr(
        payload.photoUrl || '/src/assets/images/plant_money_plant_1795784977482.jpg',
        350000
      ),
      dateAdded: payload.dateAdded || today,
      wateringFrequencyDays: freq,
      lastWateredDate: lastWatered,
      lastWateredTimestamp: new Date().toISOString(),
      nextWateringDate: nextWatering,
      sunlight: clampStr(payload.sunlight || 'Bright indirect light', 240),
      soilType: clampStr(payload.soilType || 'Well-draining potting mix', 240),
      fertilizerFrequencyDays: fertFreq,
      notes: clampStr(payload.notes, 2000),
      ...optionalCareFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Auto-create initial recurring fertilizer schedule
    const taskId = makeId('task');
    batch.set(doc(db, 'users', uid, 'careTasks', taskId), {
      id: taskId,
      ownerId: uid,
      plantId,
      type: 'Fertilizer application' as CareTaskType,
      dueDate: addDaysToDateString(today, fertFreq),
      recurrenceDays: fertFreq,
      notes: clampStr(`Scheduled ${fertFreq}-day feeding for ${cleanName}.`, 1000),
      completed: false,
      completedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Save care guide entry to user's library if rich care guidance was provided and doesn't already exist
    const hasRichCare =
      Boolean(payload.careInstructions?.trim()) ||
      Boolean(payload.wateringGuidance?.trim()) ||
      (Array.isArray(payload.commonProblems) && payload.commonProblems.length > 0);
    const guideExists = existingCareGuides.some(
      (g) => g.name.trim().toLowerCase() === normalized
    );
    if (hasRichCare && !guideExists) {
      const guideId = makeId('guide');
      batch.set(doc(db, 'users', uid, 'careGuides', guideId), {
        id: guideId,
        ownerId: uid,
        name: cleanName,
        scientificName: clampStr(payload.scientificName, 160),
        category: payload.category || 'Indoor plants',
        photoUrl: clampStr(
          payload.photoUrl || '/src/assets/images/plant_money_plant_1795784977482.jpg',
          350000
        ),
        description: clampStr(
          payload.careInstructions || payload.notes || `Saved care profile for ${cleanName}.`,
          2000
        ),
        wateringSummary: clampStr(
          payload.wateringGuidance || `Water approximately every ${freq} days when topsoil begins to dry.`,
          1000
        ),
        recommendedWateringDays: freq,
        sunlight: clampStr(payload.sunlight || 'Bright indirect light', 400),
        soil: clampStr(payload.soilType || 'Well-draining potting mix', 400),
        fertilizer: clampStr(
          payload.fertilizerGuidance || `Feed every ${fertFreq} days during active growth.`,
          500
        ),
        recommendedFertilizerDays: fertFreq,
        ...(payload.temperaturePreference?.trim()
          ? { temperaturePreference: clampStr(payload.temperaturePreference, 240) }
          : {}),
        ...(payload.humidityPreference?.trim()
          ? { humidityPreference: clampStr(payload.humidityPreference, 240) }
          : {}),
        ...(payload.careInstructions?.trim()
          ? { careInstructions: clampStr(payload.careInstructions, 3000) }
          : {}),
        commonMistakes: cleanStringList(payload.commonProblems, 12),
        beginnerTips: cleanStringList(payload.careTips, 12),
        ...(Array.isArray(payload.careSources) && payload.careSources.length > 0
          ? { sources: cleanSources(payload.careSources, 8) }
          : {}),
        careStatus: payload.careStatus || 'manual',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePlantAndRelated(
  uid: string,
  plantId: string,
  careTasks: CareTask[],
  careLogs: CareLog[],
  growthEntries: GrowthEntry[]
): Promise<void> {
  const path = `users/${uid}/plants/${plantId}`;
  try {
    const refsToDelete = [
      doc(db, 'users', uid, 'plants', plantId),
      ...careTasks
        .filter((t) => t.plantId === plantId)
        .map((t) => doc(db, 'users', uid, 'careTasks', t.id)),
      ...careLogs
        .filter((l) => l.plantId === plantId)
        .map((l) => doc(db, 'users', uid, 'careLogs', l.id)),
      ...growthEntries
        .filter((g) => g.plantId === plantId)
        .map((g) => doc(db, 'users', uid, 'growthEntries', g.id)),
    ];

    for (let i = 0; i < refsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refsToDelete.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllGardenRecords(
  uid: string,
  plants: Plant[],
  careTasks: CareTask[],
  careLogs: CareLog[],
  growthEntries: GrowthEntry[]
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const refs = [
      ...plants.map((p) => doc(db, 'users', uid, 'plants', p.id)),
      ...careTasks.map((t) => doc(db, 'users', uid, 'careTasks', t.id)),
      ...careLogs.map((l) => doc(db, 'users', uid, 'careLogs', l.id)),
      ...growthEntries.map((g) => doc(db, 'users', uid, 'growthEntries', g.id)),
    ];
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordWatering(uid: string, plant: Plant): Promise<void> {
  const today = toLocalDateString();
  const nowIso = new Date().toISOString();
  const nextDate = addDaysToDateString(today, plant.wateringFrequencyDays);
  const logId = makeId('log');
  const path = `users/${uid}/plants/${plant.id}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'plants', plant.id), {
      lastWateredDate: today,
      lastWateredTimestamp: nowIso,
      nextWateringDate: nextDate,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'careLogs', logId), {
      id: logId,
      ownerId: uid,
      plantId: plant.id,
      type: 'Watering' as CareTaskType,
      completedAt: nowIso,
      completedDate: today,
      notes: clampStr(
        `Watered on schedule (next due in ${plant.wateringFrequencyDays} days).`,
        1000
      ),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCareTask(
  uid: string,
  payload: {
    plantId: string;
    type: CareTaskType;
    dueDate: string;
    recurrenceDays: number;
    notes: string;
  },
  existingId?: string
): Promise<void> {
  if (existingId) {
    const path = `users/${uid}/careTasks/${existingId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'careTasks', existingId), {
        plantId: payload.plantId,
        type: payload.type,
        dueDate: payload.dueDate,
        recurrenceDays: Math.max(0, Math.min(365, Number(payload.recurrenceDays) || 0)),
        notes: clampStr(payload.notes, 1000),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  const taskId = makeId('task');
  const path = `users/${uid}/careTasks/${taskId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'careTasks', taskId), {
      id: taskId,
      ownerId: uid,
      plantId: payload.plantId,
      type: payload.type,
      dueDate: payload.dueDate,
      recurrenceDays: Math.max(0, Math.min(365, Number(payload.recurrenceDays) || 0)),
      notes: clampStr(payload.notes, 1000),
      completed: false,
      completedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function completeCareTask(
  uid: string,
  task: CareTask,
  existingTasks: CareTask[]
): Promise<void> {
  if (task.completed) return;

  const today = toLocalDateString();
  const nowIso = new Date().toISOString();
  const logId = makeId('log');
  const path = `users/${uid}/careTasks/${task.id}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'careTasks', task.id), {
      completed: true,
      completedAt: nowIso,
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', uid, 'careLogs', logId), {
      id: logId,
      ownerId: uid,
      plantId: task.plantId,
      type: task.type,
      completedAt: nowIso,
      completedDate: today,
      notes: clampStr(task.notes || `${task.type} completed.`, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (task.recurrenceDays > 0) {
      const nextDueDate = addDaysToDateString(today, task.recurrenceDays);
      const duplicatePending = existingTasks.some(
        (t) =>
          !t.completed &&
          t.id !== task.id &&
          t.plantId === task.plantId &&
          t.type === task.type &&
          t.dueDate === nextDueDate
      );
      if (!duplicatePending) {
        const nextTaskId = makeId('task');
        batch.set(doc(db, 'users', uid, 'careTasks', nextTaskId), {
          id: nextTaskId,
          ownerId: uid,
          plantId: task.plantId,
          type: task.type,
          dueDate: nextDueDate,
          recurrenceDays: task.recurrenceDays,
          notes: clampStr(task.notes, 1000),
          completed: false,
          completedAt: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeCareTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/careTasks/${taskId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'careTasks', taskId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addCareLogEntry(
  uid: string,
  payload: { plantId: string; type: CareTaskType; completedDate: string; notes: string }
): Promise<void> {
  const logId = makeId('log');
  const path = `users/${uid}/careLogs/${logId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'careLogs', logId), {
      id: logId,
      ownerId: uid,
      plantId: payload.plantId,
      type: payload.type,
      completedDate: payload.completedDate,
      completedAt: new Date(`${payload.completedDate}T12:00:00`).toISOString(),
      notes: clampStr(payload.notes || `${payload.type} logged.`, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCareLogEntry(
  uid: string,
  logId: string,
  payload: Partial<CareLog>,
  existingLog?: CareLog
): Promise<void> {
  const path = `users/${uid}/careLogs/${logId}`;
  try {
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (payload.plantId) updates.plantId = payload.plantId;
    if (payload.type) updates.type = payload.type;
    if (payload.completedDate) {
      updates.completedDate = payload.completedDate;
      if (!existingLog || payload.completedDate !== existingLog.completedDate) {
        updates.completedAt = new Date(`${payload.completedDate}T12:00:00`).toISOString();
      }
    }
    if (payload.notes !== undefined) {
      updates.notes = clampStr(payload.notes, 1000);
    }
    await updateDoc(doc(db, 'users', uid, 'careLogs', logId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCareLogEntry(uid: string, logId: string): Promise<void> {
  const path = `users/${uid}/careLogs/${logId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'careLogs', logId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addGrowthEntryRecord(
  uid: string,
  payload: {
    plantId: string;
    photoUrl: string;
    date: string;
    heightCm?: number;
    notes: string;
  }
): Promise<void> {
  const entryId = makeId('growth');
  const path = `users/${uid}/growthEntries/${entryId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'growthEntries', entryId), {
      id: entryId,
      ownerId: uid,
      plantId: payload.plantId,
      photoUrl: clampStr(payload.photoUrl, 350000),
      date: payload.date,
      heightCm:
        payload.heightCm !== undefined && payload.heightCm !== null
          ? Math.max(0, Math.min(10000, Number(payload.heightCm)))
          : null,
      notes: clampStr(payload.notes, 1500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateGrowthEntryRecord(
  uid: string,
  entryId: string,
  payload: {
    photoUrl?: string;
    date?: string;
    heightCm?: number | null;
    notes?: string;
  }
): Promise<void> {
  const path = `users/${uid}/growthEntries/${entryId}`;
  try {
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (payload.photoUrl) updates.photoUrl = clampStr(payload.photoUrl, 350000);
    if (payload.date) updates.date = payload.date;
    if (payload.heightCm !== undefined) {
      updates.heightCm =
        payload.heightCm === null ? null : Math.max(0, Math.min(10000, Number(payload.heightCm)));
    }
    if (payload.notes !== undefined) updates.notes = clampStr(payload.notes, 1500);
    await updateDoc(doc(db, 'users', uid, 'growthEntries', entryId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeGrowthEntryRecord(uid: string, entryId: string): Promise<void> {
  const path = `users/${uid}/growthEntries/${entryId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'growthEntries', entryId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCareGuideRecord(
  uid: string,
  payload: Partial<CareGuideEntry>,
  existingId?: string
): Promise<void> {
  const cleanName = clampStr(payload.name, 120);
  if (!cleanName) throw new Error('Guide plant name is required.');

  const commonMistakes = cleanStringList(payload.commonMistakes, 12);
  const beginnerTips = cleanStringList(payload.beginnerTips, 12);
  const sources = cleanSources(payload.sources, 8);

  if (existingId) {
    const path = `users/${uid}/careGuides/${existingId}`;
    try {
      const updates: Record<string, unknown> = {
        name: cleanName,
        scientificName: clampStr(payload.scientificName, 160),
        category: payload.category || 'Indoor plants',
        photoUrl: clampStr(
          payload.photoUrl || '/src/assets/images/plant_money_plant_1795784977482.jpg',
          350000
        ),
        description: clampStr(payload.description, 2000),
        wateringSummary: clampStr(payload.wateringSummary, 1000),
        recommendedWateringDays: Math.max(1, Math.min(365, Number(payload.recommendedWateringDays) || 7)),
        sunlight: clampStr(payload.sunlight, 400),
        soil: clampStr(payload.soil, 400),
        fertilizer: clampStr(payload.fertilizer, 500),
        recommendedFertilizerDays: Math.max(1, Math.min(365, Number(payload.recommendedFertilizerDays) || 30)),
        commonMistakes,
        beginnerTips,
        updatedAt: serverTimestamp(),
      };
      if (payload.temperaturePreference !== undefined) {
        updates.temperaturePreference = clampStr(payload.temperaturePreference, 240);
      }
      if (payload.humidityPreference !== undefined) {
        updates.humidityPreference = clampStr(payload.humidityPreference, 240);
      }
      if (payload.careInstructions !== undefined) {
        updates.careInstructions = clampStr(payload.careInstructions, 3000);
      }
      if (sources.length > 0) updates.sources = sources;
      if (payload.careStatus) updates.careStatus = payload.careStatus;
      await updateDoc(doc(db, 'users', uid, 'careGuides', existingId), updates);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  const guideId = makeId('guide');
  const path = `users/${uid}/careGuides/${guideId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'careGuides', guideId), {
      id: guideId,
      ownerId: uid,
      name: cleanName,
      scientificName: clampStr(payload.scientificName, 160),
      category: payload.category || 'Indoor plants',
      photoUrl: clampStr(
        payload.photoUrl || '/src/assets/images/plant_money_plant_1795784977482.jpg',
        350000
      ),
      description: clampStr(payload.description, 2000),
      wateringSummary: clampStr(payload.wateringSummary, 1000),
      recommendedWateringDays: Math.max(1, Math.min(365, Number(payload.recommendedWateringDays) || 7)),
      sunlight: clampStr(payload.sunlight || 'Bright indirect light', 400),
      soil: clampStr(payload.soil || 'Well-draining potting mix', 400),
      fertilizer: clampStr(payload.fertilizer || 'Balanced liquid fertilizer monthly', 500),
      recommendedFertilizerDays: Math.max(1, Math.min(365, Number(payload.recommendedFertilizerDays) || 30)),
      ...(payload.temperaturePreference?.trim()
        ? { temperaturePreference: clampStr(payload.temperaturePreference, 240) }
        : {}),
      ...(payload.humidityPreference?.trim()
        ? { humidityPreference: clampStr(payload.humidityPreference, 240) }
        : {}),
      ...(payload.careInstructions?.trim()
        ? { careInstructions: clampStr(payload.careInstructions, 3000) }
        : {}),
      commonMistakes,
      beginnerTips,
      ...(sources.length > 0 ? { sources } : {}),
      careStatus: payload.careStatus || 'manual',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeCareGuideRecord(uid: string, guideId: string): Promise<void> {
  const path = `users/${uid}/careGuides/${guideId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'careGuides', guideId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function markUserNotificationsRead(
  uid: string,
  currentReadIds: string[],
  idsToMark: string[]
): Promise<void> {
  const path = `users/${uid}/meta/notifications`;
  try {
    const merged = Array.from(new Set([...currentReadIds, ...idsToMark])).slice(-500);
    await setDoc(doc(db, 'users', uid, 'meta', 'notifications'), {
      ownerId: uid,
      readIds: merged,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
