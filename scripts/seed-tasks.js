const admin = require("firebase-admin");
admin.initializeApp();
const db = admin.firestore();

const sampleTasks = [
  {
    platform: "youtube",
    action: "subscribe",
    title: "اشترك في قناة MrBeast",
    description: "اشترك في أكبر قناة يوتيوب في العالم واحصل على 50 نقطة",
    points: 50,
    targetUrl: "https://www.youtube.com/@MrBeast",
    targetId: "UCX6OQ3DkcsbYNE6H8uQQuVA",
    estimatedTime: "30 ثانية",
    isActive: true,
    maxCompletions: 500,
    currentCompletions: 0,
  },
  {
    platform: "youtube",
    action: "subscribe",
    title: "اشترك في قناة TEDx",
    description: "اشترك في قناة TEDx للمحادثات الملهمة",
    points: 40,
    targetUrl: "https://www.youtube.com/@TEDx",
    targetId: "UCsT0YIqwnpJCM-mx7-gSA4Q",
    estimatedTime: "30 ثانية",
    isActive: true,
    maxCompletions: 300,
    currentCompletions: 0,
  },
  {
    platform: "facebook",
    action: "like",
    title: "اعجب بصفحة NASA",
    description: "تابع أحدث أخبار الفضاء من وكالة ناسا",
    points: 25,
    targetUrl: "https://www.facebook.com/NASA",
    targetId: "54aborns",
    estimatedTime: "30 ثانية",
    isActive: true,
    maxCompletions: 500,
    currentCompletions: 0,
  },
  {
    platform: "instagram",
    action: "comment",
    title: "علق على منشور Instagram",
    description: "اذهب للمنشور واكتب الكود في تعليق",
    points: 35,
    targetUrl: "https://www.instagram.com/p/EXAMPLE_POST/",
    targetId: null,
    estimatedTime: "2 دقيقة",
    isActive: true,
    maxCompletions: 300,
    currentCompletions: 0,
  },
  {
    platform: "tiktok",
    action: "comment",
    title: "علق على فيديو TikTok",
    description: "شارك برأيك على فيديو مضحك",
    points: 25,
    targetUrl: "https://www.tiktok.com/@khaby.lame",
    targetId: null,
    estimatedTime: "2 دقيقة",
    isActive: true,
    maxCompletions: 500,
    currentCompletions: 0,
  },
];

async function seedTasks() {
  console.log("🌱 Starting to seed tasks...\n");
  const batch = db.batch();
  const tasksCollection = db.collection("tasks");

  for (const task of sampleTasks) {
    const docRef = tasksCollection.doc();
    batch.set(docRef, {
      ...task,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log(`✅ Added: ${task.title}`);
  }

  await batch.commit();
  console.log(`\n🎉 Successfully seeded ${sampleTasks.length} tasks!`);
  process.exit(0);
}

seedTasks().catch((error) => {
  console.error("❌ Error seeding tasks:", error);
  process.exit(1);
});
