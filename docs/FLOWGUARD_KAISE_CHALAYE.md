# FlowGuard Kaise Chalaye — Practical Guide (Hinglish)

Ye guide tumhe step-by-step batayegi ki FlowGuard ko kaise start karna hai, kaise use karna hai, aur jo kaam ye project karta hai wo tum khud kaise karke dekh sakte ho.

## 1. FlowGuard kya karta hai — ek line me

FlowGuard tumhare backend ke saamne khada guard hai. Har request pehle guard se guzregi: API key check, IP check, rate limit check — phir backend tak jayegi. Limit cross ho to 429, galat key ho to 401, blocked IP ho to 403, backend down ho to 503.

## 2. Project start karna

### Step 1 — Redis aur Kafka start karo

PowerShell kholo aur ye do command chalao. Auto-start band hai, isliye har baar laptop chalu karne ke baad ye karna padega:

```
Start-Process "C:\Users\ASUS\Tools\Redis\start-redis.bat" -WindowStyle Minimized
Start-Process "C:\Users\ASUS\Tools\Kafka\start-kafka.bat" -WindowStyle Minimized
```

Kafka ko taiyaar hone me 20-30 second lagte hain. Thoda ruko.

### Step 2 — Backend chalao

```
cd C:\Users\ASUS\Desktop\FlowGuard\backend
npm run dev
```

Ek command se chaar process chalenge: control plane (4001), gateway (4000), sample backend (4002), analytics worker. Logs me "listening" dikhe matlab sab chalu hai. Kuch warnings aayengi, wo normal hain.

### Step 3 — Frontend chalao

Naya PowerShell kholo:

```
cd C:\Users\ASUS\Desktop\FlowGuard\frontend
npm run dev
```

Browser me kholo: http://localhost:5173

### Step 4 — Check karo sab chala ya nahi

Browser me ye teen address kholo, teeno par status ok aana chahiye:

- http://localhost:4000/health — Gateway
- http://localhost:4001/health — Control plane
- http://localhost:4002/health — Sample backend

## 3. Pehli baar setup

1. Dashboard par **Register** karo — naam, email, password.
2. **Tenant banao** — tenant tumhari company ya workspace hai. Naam do, jaise "My Company". API keys, policies, services sab tenant ke andar rehte hain.
3. **Services page** par backend register karo:
   - Service name: Sample Backend
   - Base URL: http://localhost:4002
4. Wahi page par **route banao**:
   - Route name: Users API
   - Path prefix: /api
   - Strip prefix: ON
   - Methods: ALL

   Matlab: gateway par /api/users aayega to sample backend ke /users par jayega.

5. **API Keys page** par key banao. Plain key sirf ek baar dikhegi, turant copy kar lo. Database me sirf uska hash store hota hai.

## 4. Gateway se call karke test karo

PowerShell me apni key daal kar:

```
curl.exe -H "x-api-key: TUMHARI_KEY" http://localhost:4000/api/users
```

2 users ki list aayi matlab poora flow chal gaya: client, gateway, backend, response.

Galat key daal kar dekho, 401 milega. Bina key ke call karo, tab bhi 401 milega. Yahi guard ka pehla kaam hai — bina pehchan ke andar nahi.

## 5. Rate limit khud karke dekho

Ye FlowGuard ka sabse bada kaam hai.

1. **Policies page** par tenant policy banao:
   - Algorithm: Token Bucket
   - Limit: 5
   - Window: 60000 (1 minute)
2. Wahi curl command 7-8 baar chalao.
3. Pehli 5 chalegi, uske baad **429 Too Many Requests** aayega, Retry-After header ke saath.

Matlab guard ne kaha: limit khatam, ek minute ruko. Backend par bojh gaya hi nahi.

### Chaar algorithms, kab kaunsa

- **Token Bucket** — burst allow karta hai, phir dheere-dheere refill. Aam taur par yahi best hai.
- **Fixed Window** — sabse simple, lekin window ke kinare par double burst aa sakta hai.
- **Sliding Window** — boundary burst ko smooth karta hai, halka sa approximate hai.
- **Leaky Bucket (GCRA)** — traffic ko bilkul barabar speed par rakhta hai.

Policy ki priority: API key policy sabse upar, phir route policy, phir tenant policy, sabse neeche plan default.

## 6. IP block karke dekho

1. **IP Blocks page** par apni IP 127.0.0.1 block karo.
2. Gateway call karo — **403 IP_BLOCKED** milega, sahi key ke saath bhi.
3. Block hatao (unblock), 15 second ruko, call phir chalegi.

Auto-block bhi hai: koi baar-baar galat key try kare ya limit tode, to system khud us IP ko kuch der ke liye block kar deta hai. Audit log me har action dikhta hai — kisne kab kya kiya.

## 7. Dashboard me data dekho

- **Overview** — total requests, errors, rate limited, blocked, average latency, gateway status, circuit states.
- **Traffic Analytics** — ghante ke hisaab se chart. Ye data Kafka se hokar aata hai: gateway event bhejta hai, worker use jodta hai, dashboard dikhata hai. Request kabhi analytics ki wajah se slow nahi hoti.
- **Tenant Settings** — members jodo, roles badlo, plans dekho.

Dashboard ka saara data real API se aata hai, dummy kuch nahi hai.

## 8. Apne existing project par kaise lagaye

Maan lo tumhara backend http://localhost:5000 par chalta hai.

1. Services page par service banao, Base URL me apne backend ka address do.
2. Route banao, path prefix /api rakho.
3. API key banao.
4. Apne frontend ko backend ki jagah gateway par call karwao: http://localhost:4000/api/... aur header me x-api-key bhejo.

Backend ke code me ek line bhi change nahi karni. Bas itna karne se rate limiting, IP protection, circuit breaker aur analytics mil jayenge.

## 9. Band karna

- Backend terminal me Ctrl + C — chaaro process band.
- Frontend terminal me Ctrl + C.
- Redis aur Kafka ki minimized windows band kar do, ya chalte rehne do, koi nuksan nahi.

## 10. Fresh start — data saaf karna

Agar sab delete karke dobara shuru karna hai:

1. Backend band karo.
2. Backend folder me ye chalao:

```
node -e "const m=require('mongoose');m.connect('mongodb://localhost:27017/flowguard').then(async()=>{await m.connection.dropDatabase();console.log('Database saaf ho gaya');process.exit(0)})"
```

3. Backend dobara chalao, dashboard se logout karke fresh register karo.

## 11. Aam problems aur unka hal

- **Gateway call par 401** — API key galat hai ya header ka naam galat hai. Header hamesha x-api-key hoga.
- **404 aaya** — route match nahi hua. Path prefix aur strip prefix check karo.
- **429 turant aa gaya** — policy limit bahut kam hai, ya purani policy lagi hai. Policies page dekho.
- **403 aa raha hai** — tumhari IP block hai, IP Blocks page se hatao.
- **Dashboard khali hai** — backend chalu hai ya nahi check karo, phir page refresh karo.
- **Backend start par laal line** — snapshot refresh fail wali line startup par normal hai, gateway 15 second me khud theek kar leta hai.
- **Redis ya Kafka error** — Step 1 wale dono command dobara chalao.

## 12. Interview me ye guide kaise kaam aayegi

Demo ka order yaad rakho: pehle bina key call karke 401 dikhao, phir sahi key se 200, phir limit tod kar 429, phir IP block karke 403, aakhir me dashboard analytics. Ye paanch step me poora project samajh aa jata hai.

Ek line yaad rakho: **Redis register hai, FlowGuard guard hai. Redis number deta hai, decision FlowGuard leta hai.**
