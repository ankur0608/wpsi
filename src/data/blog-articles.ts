const networkQuestions = [
  {
    question: 'Which OSI layer uses IP addresses to forward packets between networks?',
    choices: ['Physical', 'Network', 'Data link', 'Transport'],
    answer: 'B. Network.',
    explanation: 'IP forwarding uses Layer 3 addresses. Layer 2 uses frame addresses, while Layer 4 uses ports to identify transport endpoints.',
  },
  {
    question: 'Which protocol resolves the MAC address for an IPv4 next hop on Ethernet?',
    choices: ['DNS', 'ICMP', 'DHCP', 'ARP'],
    answer: 'D. ARP.',
    explanation: 'ARP resolves a local IPv4 address to a link-layer address. DNS looks up names, and DHCP can assign IP configuration.',
  },
  {
    question: 'What does the TCP three-way handshake establish?',
    choices: ['A connection with synchronized initial sequence numbers', 'A shared encryption key', 'A local MAC address', 'A DNS cache'],
    answer: 'A. A connection with synchronized initial sequence numbers.',
    explanation: 'SYN, SYN-ACK, and ACK confirm the starting sequence numbers in both directions. When encryption is used, a separate protocol such as TLS handles cryptographic setup.',
  },
  {
    question: 'Which statement about UDP is correct?',
    choices: ['It guarantees delivery in send order.', 'It retransmits missing datagrams automatically.', 'It preserves datagram boundaries without guaranteeing delivery.', 'It requires a SYN before sending a datagram.'],
    answer: 'C. It preserves datagram boundaries without guaranteeing delivery.',
    explanation: 'Applications using UDP add their own recovery or ordering behavior when they need those features.',
  },
  {
    question: 'What is the broadcast address for 192.168.10.96/27?',
    choices: ['192.168.10.95', '192.168.10.127', '192.168.10.128', '192.168.10.126'],
    answer: 'B. 192.168.10.127.',
    explanation: 'A /27 block holds 32 addresses. Starting at .96, the last address is .96 + 31 = .127. The .126 address is the last usable host address.',
  },
  {
    question: 'How many usable host addresses are available on a conventional /28 IPv4 subnet?',
    choices: ['8', '16', '30', '14'],
    answer: 'D. 14.',
    explanation: 'A /28 leaves four host bits. Of the 16 addresses, one is the network address and one is the broadcast address.',
  },
  {
    question: 'When a host uses its default gateway to reach another subnet, whose MAC address goes in the destination field of the first Ethernet frame?',
    choices: ['The default gateway’s local interface', 'The remote destination host', 'The DNS server', 'The sending host'],
    answer: 'A. The default gateway’s local interface.',
    explanation: 'The Ethernet frame only needs to reach the next hop. The IP packet still identifies the remote destination.',
  },
  {
    question: 'A forwarding table has routes for 203.0.113.0/24 and 203.0.113.128/25. Which route matches 203.0.113.150 most specifically?',
    choices: ['203.0.113.0/24', 'The default route', '203.0.113.128/25', 'Neither route'],
    answer: 'C. 203.0.113.128/25.',
    explanation: 'Both routes cover .150. The /25 starts at .128, ends at .255, and matches one more prefix bit than the /24.',
  },
];

export const computerNetworksPost = {
  slug: 'computer-networks',
  category: 'Technical Paper',
  title: 'Computer Networks Study Guide with 8 Practice MCQs',
  date: 'Oct 12, 2025',
  updatedOn: '2026-12-03',
  readTime: '7 min read',
  imageUrl: '/images/blogs/computer-networks-study-guide.webp',
  imageAlt: 'Ethernet cables connected to a network switch',
  metaTitle: 'Computer Networks Study Guide with 8 MCQs | MCQ Prep Zone',
  metaDescription: 'Review network layers, TCP and UDP, routing, and IPv4 subnetting. Follow two solved examples and try 8 practice MCQs with explained answers.',
  content: `
    <p class="text-lg leading-relaxed mb-6">When your computer sends a packet to a website, how does it know where to send it next? The answer connects topics that are easier to learn together, including IP addresses, Ethernet frames, ARP, and routing. Review the concepts below, work through two subnetting problems, and test yourself with eight practice questions.</p>

    <nav aria-label="In this guide" class="rounded-2xl border border-dark-200 bg-dark-50 p-5 mb-8">
      <p class="font-bold mb-2">In this guide</p>
      <ul class="list-disc pl-5 space-y-1">
        <li><a class="text-primary-700 underline" href="#network-layers">Network layers and packet delivery</a></li>
        <li><a class="text-primary-700 underline" href="#transport-protocols">TCP and UDP</a></li>
        <li><a class="text-primary-700 underline" href="#ipv4-subnetting">IPv4 subnetting with solved examples</a></li>
        <li><a class="text-primary-700 underline" href="#practice-questions">8 practice MCQs</a></li>
      </ul>
    </nav>

    <h2 id="network-layers" class="scroll-mt-28 font-display text-2xl font-bold mt-10 mb-4">Network layers and packet delivery</h2>
    <p class="mb-4">The OSI model separates networking into seven layers. To distinguish the middle three layers, look at what each one uses to deliver data.</p>
    <div class="overflow-x-auto mb-5">
      <table class="w-full text-sm text-left border-collapse [&_th]:p-3 [&_td]:p-3 [&_tr]:border-b [&_tr]:border-dark-200">
        <caption class="sr-only">Functions and examples of three OSI layers</caption>
        <thead class="bg-dark-50"><tr><th scope="col">Layer</th><th scope="col">What it does</th><th scope="col">Example</th></tr></thead>
        <tbody>
          <tr><th scope="row">4 · Transport</th><td>Uses ports to identify endpoints on a host.</td><td>TCP, UDP</td></tr>
          <tr><th scope="row">3 · Network</th><td>Uses IP addresses to forward packets between networks.</td><td>IPv4, IPv6</td></tr>
          <tr><th scope="row">2 · Data link</th><td>Moves frames across a local link.</td><td>Ethernet</td></tr>
        </tbody>
      </table>
    </div>
    <p class="mb-4">On an Ethernet IPv4 network, a host uses ARP to find the MAC address of a local next hop. If the destination is on the same subnet, that next hop is usually the destination itself. If the destination is on another network, the next hop is usually the default gateway. The Ethernet frame goes to the gateway’s MAC address while the IP packet carries the remote destination’s IP address.</p>
    <p class="mb-4">A Layer 2 switch forwards a known unicast frame using its MAC address table. A router looks up the destination IP address and chooses the most specific matching prefix. If routes exist for <code>192.0.2.0/24</code> and <code>192.0.2.64/26</code>, a packet addressed to <code>192.0.2.80</code> matches both. The router selects the <code>/26</code> route because it matches more bits of the address.</p>

    <h2 id="transport-protocols" class="scroll-mt-28 font-display text-2xl font-bold mt-10 mb-4">TCP and UDP</h2>
    <p class="mb-4"><strong>TCP</strong> delivers an ordered stream of bytes and can retransmit missing data. During a typical connection setup, the client sends SYN, the server responds with SYN-ACK, and the client replies with ACK. The exchange synchronizes the initial sequence numbers for both endpoints.</p>
    <p class="mb-4"><strong>UDP</strong> sends independent datagrams and preserves their message boundaries. UDP itself provides no connection handshake, retransmission, or ordering guarantee. An application can add its own handling for lost or out-of-order datagrams.</p>

    <h2 id="ipv4-subnetting" class="scroll-mt-28 font-display text-2xl font-bold mt-10 mb-4">IPv4 subnetting with solved examples</h2>
    <p class="mb-4">An IPv4 address has 32 bits. A <code>/26</code> prefix leaves 6 host bits, giving <strong>2<sup>6</sup> = 64 addresses</strong>. In an ordinary broadcast subnet, the first address identifies the network and the last is reserved for broadcast, leaving 62 usable host addresses. A <code>/31</code> point-to-point link is a special case where both addresses can identify endpoints. A <code>/32</code> prefix identifies a single address.</p>
    <h3 class="text-xl font-bold mt-6 mb-2">Example 1 · Find the subnet for 192.168.1.45/26</h3>
    <ol class="list-decimal pl-5 space-y-2 mb-4">
      <li>The subnet mask is <code>255.255.255.192</code>. Its last octet is <code>11000000</code> in binary, so the block size is <strong>256 − 192 = 64</strong>.</li>
      <li>45 belongs to the first block, from 0 to 63. The network address is <code>192.168.1.0</code> and the broadcast address is <code>192.168.1.63</code>.</li>
      <li>The usable host range is <code>192.168.1.1</code> through <code>192.168.1.62</code>.</li>
    </ol>
    <h3 class="text-xl font-bold mt-6 mb-2">Example 2 · Choose a prefix for 28 hosts</h3>
    <p class="mb-4">Four host bits give 16 addresses, with 14 usable. Five host bits give 32 addresses, with 30 usable. Choose <strong>/27</strong> because <strong>32 − 5 = 27</strong> prefix bits. If the block begins at <code>192.168.10.64</code>, the broadcast address is <code>192.168.10.95</code> and the usable range is <code>.65</code> to <code>.94</code>.</p>

    <h2 id="practice-questions" class="scroll-mt-28 font-display text-2xl font-bold mt-10 mb-4">8 computer networking practice MCQs</h2>
    <p class="mb-4">Choose an answer first, then open the explanation to check your reasoning.</p>
    <ol class="list-decimal pl-6 space-y-5">
      ${networkQuestions.map(({ question, choices, answer, explanation }) => `
        <li>
          <p class="font-semibold">${question}</p>
          <ol type="A" class="list-[upper-alpha] pl-6">${choices.map(choice => `<li>${choice}</li>`).join('')}</ol>
          <details class="mt-2 rounded-xl bg-dark-50 p-3">
            <summary class="cursor-pointer font-semibold text-primary-700">Show answer</summary>
            <p class="mt-2"><strong>${answer}</strong> ${explanation}</p>
          </details>
        </li>
      `).join('')}
    </ol>

    <h2 class="font-display text-2xl font-bold mt-10 mb-4">References and further study</h2>
    <ul class="list-disc pl-5 space-y-2 [&_a]:text-primary-700 [&_a]:underline">
      <li><a href="https://www.rfc-editor.org/rfc/rfc9293.html">RFC 9293 · TCP</a> and <a href="https://www.rfc-editor.org/info/rfc768/">RFC 768 · UDP</a></li>
      <li><a href="https://www.rfc-editor.org/info/rfc826/">RFC 826 · Ethernet Address Resolution Protocol</a></li>
      <li><a href="https://www.rfc-editor.org/info/rfc4632/">RFC 4632 · CIDR</a> and <a href="https://www.rfc-editor.org/info/rfc3021/">RFC 3021 · IPv4 /31 point-to-point links</a></li>
      <li>Continue with <a href="/blog/tcp-vs-udp">TCP and UDP</a>, <a href="/blog/ip-addressing-subnetting">IP addressing and subnetting</a>, or <a href="/blog/network-topologies">network topologies</a>.</li>
    </ul>
  `,
};

export const mockTestReviewPost = {
  slug: 'rahuls-strategy',
  category: 'Study Strategy',
  title: 'How to Review Mock Tests and Fix Weak Topics',
  date: 'Oct 08, 2025',
  updatedOn: '2026-12-03',
  readTime: '4 min read',
  imageUrl: '/images/blogs/rahuls-strategy.svg',
  imageAlt: 'Three steps for reviewing mock tests: log mistakes, practise weak topics, and retest',
  metaTitle: 'How to Review Mock Tests and Fix Weak Topics | MCQ Prep Zone',
  metaDescription: 'Learn how to review mock-test mistakes, choose topics for targeted practice, and retest to check whether your exam preparation is improving.',
  content: `
    <p class="text-lg leading-relaxed mb-6">After a mock test, the score tells you how the attempt went. Your mistakes tell you what to study next. Spend your review time finding repeated errors and deciding what you will do differently on the next attempt.</p>

    <h2 class="font-display text-2xl font-bold mt-10 mb-4">1. Log what went wrong</h2>
    <p class="mb-4">Review wrong answers, guesses that turned out right, and questions you left blank. For each one, note the topic and the earliest point where your reasoning went wrong. Group your mistakes so you can choose the right kind of practice.</p>
    <ul class="list-disc pl-5 space-y-2 mb-4">
      <li><strong>Concept gap.</strong> Write the rule in your own words and solve a new example without notes.</li>
      <li><strong>Calculation error.</strong> Mark the first incorrect step and check it with an independent method when possible.</li>
      <li><strong>Misread question.</strong> Identify the word or condition you missed and mark it on similar questions.</li>
      <li><strong>Time pressure.</strong> Solve the question untimed to see whether you know the method. Then practise a short timed set.</li>
    </ul>

    <h2 class="font-display text-2xl font-bold mt-10 mb-4">2. Turn repeated errors into a practice plan</h2>
    <p class="mb-4">Start with a topic where you made the same mistake more than once. Give yourself a specific task for the next session. If you mix up network and broadcast addresses, work through one subnetting calculation slowly, solve a few new questions, and record which step goes wrong.</p>
    <aside class="rounded-2xl border border-dark-200 bg-dark-50 p-5 my-6">
      <h3 class="font-bold mb-2">Example error-log entry</h3>
      <p class="mb-2">While calculating an IPv4 subnet, I used the last usable host address as the broadcast address.</p>
      <p><strong>Next action.</strong> Write out the network address, usable range, and broadcast address for three new prefixes. Then try one unfamiliar problem under time pressure.</p>
    </aside>

    <h2 class="font-display text-2xl font-bold mt-10 mb-4">3. Retest with unfamiliar questions</h2>
    <p class="mb-4">Revisit the topic after a break using questions you have never seen. Compare how often you repeat the original error and how long you need to solve the problem. Record the number of questions alongside your accuracy, because a single wrong answer changes the percentage a lot in a small set.</p>
    <p class="mb-4">Before your next full mock, check the official instructions for time limits, marking, and permitted materials. Then use the same conditions for your practice. In the final review, focus on differences between attempts that you can trace back to a change in your method.</p>

    <h2 class="font-display text-2xl font-bold mt-10 mb-4">Try it in your next review</h2>
    <p>Pick one recent mock and review five questions you missed or guessed. Write a specific next action for each. For a worked example and new questions, use the <a class="text-primary-700 underline" href="/blog/computer-networks#ipv4-subnetting">IPv4 subnetting practice guide</a>. If your exam is close, see the <a class="text-primary-700 underline" href="/blog/syllabus-90-days#final-week-checklist">final-week revision plan</a>.</p>
  `,
};

