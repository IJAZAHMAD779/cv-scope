import fs from 'fs';

const envContent = fs.readFileSync('.env', 'utf8');
const match = envContent.match(/GEMINI_API_KEY=(.*)/);
const apiKey = match ? match[1].trim() : '';

console.log('Testing with API Key ending in:', apiKey.slice(-6));

async function testModel(modelName) {
  console.log(`\n--- Testing ${modelName} ---`);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
  
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Respond with valid JSON: {"status": "ok", "message": "hello"}' }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2
        }
      })
    });

    console.log('HTTP Status:', res.status, res.statusText);
    const data = await res.json();
    if (res.ok) {
      console.log('Success! Response content:', data?.candidates?.[0]?.content?.parts?.[0]?.text);
      return true;
    } else {
      console.log('Error payload:', JSON.stringify(data, null, 2));
      return false;
    }
  } catch (err) {
    console.error('Fetch error:', err);
    return false;
  }
}

async function run() {
  await testModel('gemini-3.5-flash-lite');
  await testModel('gemini-3.6-flash');
  await testModel('gemini-2.5-flash-lite');
}

run();
