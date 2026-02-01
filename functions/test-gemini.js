const {GoogleGenerativeAI} = require("@google/generative-ai");

async function test() {
  const genAI = new GoogleGenerativeAI(
    "AIzaSyD4LXPUD1ecBcA18rLKM84z1NteNPKkLZQ"
  );
  const model = genAI.getGenerativeModel({model: "gemini-2.0-flash"});

  const result = await model.generateContent("Say hello in Arabic");
  console.log(result.response.text());
}

test().catch(console.error);
