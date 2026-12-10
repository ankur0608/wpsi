const heading = 'font-display text-2xl font-bold mt-10 mb-4';
const table = 'w-full text-left text-sm border-collapse [&_th]:p-3 [&_td]:p-3 [&_tr]:border-b [&_tr]:border-dark-200';
const answer = 'rounded-xl bg-dark-50 p-4 mb-4';
const summary = 'cursor-pointer font-semibold text-primary-700';
const links = 'list-disc pl-5 space-y-2 [&_a]:text-primary-700 [&_a]:underline';

export const microprocessorGuide = {
  slug: 'microprocessors-vs-microcontrollers',
  category: 'Electronics',
  title: 'Microprocessor vs Microcontroller with 8085 and 8051 Examples',
  date: 'Sep 28, 2025',
  updatedOn: '2026-12-04',
  readTime: '5 min read',
  imageUrl: '/images/blogs/microprocessors-vs-microcontrollers.svg',
  imageAlt: 'Intel 8085 processor alongside an AT89S51 microcontroller',
  metaTitle: 'Microprocessor vs Microcontroller | 8085 and 8051',
  metaDescription: 'Compare the Intel 8085 and 8051-family AT89S51, calculate addressable memory, and see how on-chip peripherals change an embedded design.',
  content: `
    <p class="text-lg leading-relaxed mb-6">A microprocessor provides the processing core of a system. A microcontroller typically combines a processor with program storage, RAM, and peripherals for controlling hardware. The Intel 8085 and the 8051-family AT89S51 illustrate the difference. Comparing specific devices matters because integration varies across products and generations.</p>

    <h2 class="${heading}">Compare the 8085 and AT89S51</h2>
    <div class="overflow-x-auto mb-5">
      <table class="${table}">
        <caption class="sr-only">Intel 8085 and AT89S51 comparison</caption>
        <thead class="bg-dark-50"><tr><th scope="col">Feature</th><th scope="col">Intel 8085</th><th scope="col">AT89S51 (8051 family)</th></tr></thead>
        <tbody>
          <tr><th scope="row">CPU</th><td>8-bit processor</td><td>8-bit controller with an 80C51-compatible instruction set</td></tr>
          <tr><th scope="row">Program and data storage</th><td>External program and data memory in a typical system</td><td>4 KB of on-chip program flash and 128 bytes of internal RAM</td></tr>
          <tr><th scope="row">Timing and peripheral I/O</th><td>A system can add chips for timer functions and parallel I/O. The 8085 itself has serial input and output pins.</td><td>Two on-chip 16-bit timers, a UART, and 32 programmable I/O lines. Some pins share functions.</td></tr>
          <tr><th scope="row">Design implication</th><td>The board designer chooses and connects external memory and supporting devices.</td><td>A small controller can fit inside the device’s on-chip resources. Check the part’s pin functions before wiring it.</td></tr>
        </tbody>
      </table>
    </div>

    <h2 class="${heading}">Worked example · How much memory can an 8085 address?</h2>
    <p class="mb-4">The 8085 has an 8-bit data bus and a 16-bit address. The data bus width tells you how many bits a transfer can carry at once. The address width tells you how many byte locations the processor can select.</p>
    <ol class="list-decimal pl-5 space-y-2 mb-4">
      <li>Sixteen address bits give 2<sup>16</sup> = 65,536 distinct addresses, from <code>0000H</code> through <code>FFFFH</code>.</li>
      <li>Each location addresses one byte, giving a 64 KiB memory address space. The board’s actual memory can be smaller.</li>
      <li>If a board maps 8 KiB of ROM starting at <code>0000H</code>, the last byte is <code>1FFFH</code>. The ROM spans <code>2000H</code> bytes, and the range counts both the first and the last address.</li>
    </ol>

    <h2 class="${heading}">Worked example · Build a simple timed indicator</h2>
    <p class="mb-4">Suppose a board must blink two indicator LEDs and respond to a button. An AT89S51 can store the control program in its flash, count time using an on-chip timer, and use three I/O lines for the LEDs and button. Check the datasheet for clock and pin settings and size the LED resistors for the actual circuit. With an 8085, the board also needs external program storage and can use a separate timer or parallel I/O device to carry out those jobs.</p>

    <h2 class="${heading}">Check your understanding</h2>
    <details class="${answer}"><summary class="${summary}">Which width determines the 8085’s addressable memory: 8 or 16 bits?</summary><p class="mt-2"><strong>16 bits.</strong> The 8-bit width describes the data bus. The 16-bit address selects one of 65,536 byte locations.</p></details>
    <details class="${answer}"><summary class="${summary}">Is 4 KB of flash a property of every 8051-family part?</summary><p class="mt-2"><strong>No.</strong> It is the specification for the AT89S51. Check the device datasheet for the storage size, peripheral set, and pin assignments of another part.</p></details>

    <h2 class="${heading}">References and further study</h2>
    <ul class="${links}">
      <li><a href="https://www.bitsavers.org/components/intel/MCS80/98-153D__MCS-80_Users_Manual_Oct77.pdf#page=130">Intel MCS-80 User’s Manual, 8085 specifications</a></li>
      <li><a href="https://ww1.microchip.com/downloads/en/devicedoc/doc2487.pdf">AT89S51 device datasheet</a></li>
      <li>Continue with the <a href="/blog/intro-to-8051-microcontroller">8051 architecture guide</a>.</li>
    </ul>
  `,
};

export const subnettingGuide = {
  slug: 'ip-addressing-subnetting',
  category: 'Computer Networks',
  title: 'IPv4 Addressing and Subnetting with Worked CIDR Examples',
  date: 'Nov 15, 2025',
  updatedOn: '2026-12-04',
  readTime: '6 min read',
  imageUrl: '/images/blogs/ip-addressing-subnetting.svg',
  imageAlt: 'IPv4 /24 subnet showing the mask, network, broadcast, and host count',
  metaTitle: 'IPv4 Subnetting and CIDR with Worked Examples',
  metaDescription: 'Calculate network addresses, broadcast addresses, subnet masks, and host ranges with worked /27 and /20 examples and a VLSM exercise.',
  content: `
    <p class="text-lg leading-relaxed mb-6">Use the prefix in an IPv4 subnetting problem to find the mask, network address, broadcast address, and usable host range. This guide walks through two different octet boundaries and shows how to allocate blocks of different sizes.</p>

    <h2 class="${heading}">What a CIDR prefix tells you</h2>
    <p class="mb-4">An IPv4 address has 32 bits. A prefix such as <code>/27</code> sets aside 27 leading bits for the network prefix and leaves 5 bits for addresses within the block. The subnet mask has ones in the prefix positions and zeros in the remaining positions. Use the explicit prefix to work out the subnet size, even when an address resembles an old Class A, B, or C range.</p>
    <ol class="list-decimal pl-5 space-y-2 mb-4">
      <li>Calculate <strong>32 − prefix length</strong> to find the number of host bits.</li>
      <li>Use <strong>2<sup>host bits</sup></strong> to find the number of addresses in the block.</li>
      <li>Clear the host bits to find the network address. Set all host bits to one to find the conventional broadcast address.</li>
      <li>For an ordinary broadcast subnet, usable host addresses run from the network address plus one through the broadcast address minus one.</li>
    </ol>

    <h2 class="${heading}">Example 1 · Find the subnet for 192.0.2.77/27</h2>
    <p class="mb-4">The mask is <code>255.255.255.224</code>. In binary the last octet of the mask is <code>11100000</code>. The last octet of the address is <code>01001101</code> (77). Applying the mask leaves <code>01000000</code> (64), giving the network address <code>192.0.2.64</code>.</p>
    <p class="mb-4">Five host bits give a block size of 32. The addresses in this block run from <code>192.0.2.64</code> to <code>192.0.2.95</code>. The broadcast address ends in <code>.95</code> and the 30 usable addresses run from <code>.65</code> to <code>.94</code>.</p>

    <h2 class="${heading}">Example 2 · Find the subnet for 172.16.35.200/20</h2>
    <p class="mb-4">The mask is <code>255.255.240.0</code>. The third octet is the one to inspect because 20 prefix bits include the first two octets and four bits of the third. Boundaries in that octet occur every <strong>256 − 240 = 16</strong>. The value 35 falls in the block from 32 to 47.</p>
    <p class="mb-4">The network is <code>172.16.32.0</code>, the broadcast address is <code>172.16.47.255</code>, and the host range is <code>172.16.32.1</code> through <code>172.16.47.254</code>. Twelve host bits give 4,096 total addresses and 4,094 usable host addresses.</p>

    <h2 class="${heading}">Allocate subnets of different sizes</h2>
    <p class="mb-4">Variable-length subnet masks, or VLSM, let you allocate different prefix lengths from a larger block. Suppose you have <code>198.51.100.0/24</code> and need subnets for 50 hosts and 25 hosts. Allocate the larger subnet first to make the boundaries easier to track.</p>
    <ul class="list-disc pl-5 space-y-2 mb-4">
      <li><strong>50 hosts.</strong> Six host bits leave 62 usable addresses. Allocate <code>198.51.100.0/26</code>, which occupies <code>.0</code> through <code>.63</code>.</li>
      <li><strong>25 hosts.</strong> Five host bits leave 30 usable addresses. Allocate <code>198.51.100.64/27</code>, which occupies <code>.64</code> through <code>.95</code>. It begins at a valid multiple of 32 and does not overlap the first block.</li>
    </ul>
    <p class="mb-4">The ordinary host-count rule has exceptions. Both addresses of a <code>/31</code> can be endpoint addresses on an IPv4 point-to-point link. A <code>/32</code> prefix identifies one address.</p>

    <h2 class="${heading}">Try two subnet calculations</h2>
    <details class="${answer}"><summary class="${summary}">Find the broadcast address for 203.0.113.139/28.</summary><p class="mt-2"><strong>203.0.113.143.</strong> A /28 has 16 addresses. The fourth octet 139 lies in the block 128–143, so 143 is the last address.</p></details>
    <details class="${answer}"><summary class="${summary}">What is the smallest ordinary subnet that fits 60 hosts?</summary><p class="mt-2"><strong>/26.</strong> Five host bits allow 30 usable hosts. Six allow 62, so the prefix length is 32 − 6 = 26.</p></details>

    <h2 class="${heading}">References and further study</h2>
    <ul class="${links}">
      <li><a href="https://www.rfc-editor.org/info/rfc4632/">RFC 4632, CIDR address assignment</a></li>
      <li><a href="https://www.rfc-editor.org/info/rfc3021/">RFC 3021, 31-bit prefixes on point-to-point links</a></li>
      <li>Review packet delivery and routing in the <a href="/blog/computer-networks">Computer Networks Study Guide</a>.</li>
    </ul>
  `,
};

export const cyberSecurityGuide = {
  slug: 'cyber-security-fundamentals',
  category: 'Technology',
  title: 'Cyber Security Fundamentals for Exam Preparation',
  date: 'Nov 24, 2025',
  updatedOn: '2026-12-04',
  readTime: '5 min read',
  imageUrl: '/images/blogs/cyber-security-fundamentals.svg',
  metaTitle: 'Cyber Security Basics | CIA Triad, Encryption and Signatures',
  metaDescription: 'Learn the CIA triad, how encryption and digital signatures work, and which defensive control fits common exam scenarios.',
  content: `
    <p class="text-lg leading-relaxed mb-6">A backup, a file signature, and an encrypted connection solve different problems. Start by asking what the system must protect and what the user needs to verify. That question helps you choose the right control in a multiple-choice scenario.</p>

    <h2 class="${heading}">The CIA triad</h2>
    <div class="overflow-x-auto mb-5">
      <table class="${table}">
        <caption class="sr-only">The three security objectives and example controls</caption>
        <thead class="bg-dark-50"><tr><th scope="col">Objective</th><th scope="col">What can go wrong</th><th scope="col">Example control</th></tr></thead>
        <tbody>
          <tr><th scope="row">Confidentiality</th><td>A person who lacks permission reads an exam register.</td><td>Restrict access and encrypt stored copies as appropriate.</td></tr>
          <tr><th scope="row">Integrity</th><td>A published schedule is changed without authorization.</td><td>Verify the file using a signature and a trusted verification key.</td></tr>
          <tr><th scope="row">Availability</th><td>Authorized staff cannot access records after a system failure.</td><td>Keep tested backups and practise restoring them.</td></tr>
        </tbody>
      </table>
    </div>
    <p class="mb-4">One control may support more than one objective. A practice question can usually be answered by identifying the immediate problem, such as disclosure, tampering, or loss of access.</p>

    <h2 class="${heading}">Encryption, hashes, and digital signatures</h2>
    <ul class="list-disc pl-5 space-y-2 mb-4">
      <li><strong>Encryption</strong> transforms readable data into ciphertext using an algorithm and a key. An authorized recipient uses the appropriate key to recover the data. Symmetric encryption uses a shared secret key.</li>
      <li><strong>A cryptographic hash</strong> produces a digest from input data. If you get the reference digest from a trusted source, you can compare it with a newly calculated digest to detect a change. If someone can replace both the file and the digest, that comparison alone provides no assurance about the publisher.</li>
      <li><strong>A digital signature</strong> is produced with a private signing key and checked with the corresponding public key. Successful verification supports integrity and authenticity when the public key is trusted for that signer. A signed file can still be readable by anyone. Signature algorithms perform specific signing operations, which differ from encrypting a file.</li>
    </ul>

    <h2 class="${heading}">Worked example · Choose the control for a published schedule</h2>
    <p class="mb-4">An exam office publishes a schedule for everyone to read. The main requirement is for readers to verify who published it and detect edits. The office signs the schedule, and readers verify it using a public key they trust as the office’s key. If the office sends a confidential draft to a small group first, it also needs access controls or encryption to restrict who can read it.</p>

    <h2 class="${heading}">Common threats and defensive controls</h2>
    <ul class="list-disc pl-5 space-y-2 mb-4">
      <li><strong>Phishing.</strong> A message impersonates a trusted source to obtain information or prompt an action. Check unexpected requests through a separate, known channel and use multifactor authentication for important accounts.</li>
      <li><strong>Ransomware.</strong> Malware can lock data or systems. Protect recovery by keeping isolated backups and testing how to restore them.</li>
      <li><strong>Unauthorized access.</strong> Give accounts the permissions they need for their work. Remove access when it is no longer needed.</li>
    </ul>

    <h2 class="${heading}">Check your understanding</h2>
    <details class="${answer}"><summary class="${summary}">Can someone read a digitally signed file that is publicly posted?</summary><p class="mt-2"><strong>Yes.</strong> A signature enables verification. Confidentiality requires a separate protective measure.</p></details>
    <details class="${answer}"><summary class="${summary}">What is missing if an unknown person sends a file and its checksum together?</summary><p class="mt-2"><strong>A trusted reference.</strong> Matching the checksum does not establish who created the file when the same unknown sender could have replaced both items.</p></details>

    <h2 class="${heading}">References and further study</h2>
    <ul class="${links}">
      <li><a href="https://csrc.nist.gov/pubs/fips/186-5/final">NIST FIPS 186-5, Digital Signature Standard</a></li>
      <li>NIST definitions for <a href="https://csrc.nist.gov/glossary/term/encryption">encryption</a> and <a href="https://csrc.nist.gov/glossary/term/digital_signature">digital signatures</a></li>
      <li>Read the <a href="/blog/basic-cyber-laws-india">separate study guide to India’s Information Technology Act</a>.</li>
    </ul>
  `,
};

export const cyberLawGuide = {
  slug: 'basic-cyber-laws-india',
  category: 'Technology',
  title: 'Key Sections of the Indian IT Act for Exams',
  date: 'Mar 11, 2026',
  updatedOn: '2026-12-04',
  readTime: '4 min read',
  imageUrl: '/images/blogs/basic-cyber-laws-india.svg',
  metaTitle: 'India IT Act Study Guide | Sections 43, 65, 66, 66C and 66D',
  metaDescription: 'Compare sections 43, 65, 66, 66C and 66D of India’s Information Technology Act with examples and references to the statutory text.',
  content: `
    <p class="text-lg leading-relaxed mb-6">In IT Act questions, read the facts before choosing a section. The use of someone else’s password, cheating by impersonation, and tampering with source code required to be kept by law are distinct facts. Similar exam scenarios can involve more than one provision.</p>

    <h2 class="${heading}">Five sections to distinguish</h2>
    <div class="overflow-x-auto mb-5">
      <table class="${table}">
        <caption class="sr-only">Selected provisions of India’s Information Technology Act, 2000</caption>
        <thead class="bg-dark-50"><tr><th scope="col">Section</th><th scope="col">What to look for</th></tr></thead>
        <tbody>
          <tr><th scope="row">43</th><td>Specified acts involving a computer or computer system without permission, such as unauthorized access or copying data. The provision provides for compensation to the person affected.</td></tr>
          <tr><th scope="row">65</th><td>Knowing or intentional concealment, destruction, or alteration of computer source code where the code is required by law to be kept or maintained. It also covers knowingly or intentionally causing those actions.</td></tr>
          <tr><th scope="row">66</th><td>A person commits an act listed in section 43 dishonestly or fraudulently. That additional condition is important when distinguishing the two sections.</td></tr>
          <tr><th scope="row">66C</th><td>Dishonest or fraudulent use of another person’s electronic signature, password, or other unique identification feature.</td></tr>
          <tr><th scope="row">66D</th><td>Cheating by personation using a communication device or computer resource.</td></tr>
        </tbody>
      </table>
    </div>

    <h2 class="${heading}">Apply the distinction to a question</h2>
    <p class="mb-4"><strong>Practice scenario.</strong> A person fraudulently uses another person’s password. A second person poses as an official online and tricks someone into sending money. The password detail points to section 66C. The online impersonation used to cheat points to section 66D. An exam question that gives both facts may require considering both sections.</p>
    <p class="mb-4">For a question about computer source code, look for the legal obligation to keep or maintain that code. The presence of an edited file alone is insufficient to select section 65.</p>

    <h2 class="${heading}">Check your understanding</h2>
    <details class="${answer}"><summary class="${summary}">Which section specifically addresses tampering with computer source code required by law to be kept?</summary><p class="mt-2"><strong>Section 65.</strong> Its wording includes both the nature of the conduct and the legal duty to keep or maintain the code.</p></details>
    <details class="${answer}"><summary class="${summary}">What condition does section 66 add to the acts listed in section 43?</summary><p class="mt-2"><strong>The act must be done dishonestly or fraudulently.</strong> Check the question for facts establishing that condition.</p></details>

    <h2 class="${heading}">Source</h2>
    <ul class="${links}">
      <li><a href="https://www.indiacode.nic.in/bitstream/123456789/13116/1/it_act_2000_updated.pdf">India Code, Information Technology Act, 2000</a></li>
      <li>For technical context, see the <a href="/blog/cyber-security-fundamentals">cyber security fundamentals guide</a>.</li>
    </ul>
  `,
};

export const examStudyPlan = {
  slug: 'syllabus-90-days',
  category: 'Exam Strategy',
  title: '90-Day Exam Study Plan with a Final-Week Checklist',
  date: 'Oct 15, 2025',
  updatedOn: '2026-12-04',
  readTime: '5 min read',
  imageUrl: '/images/blogs/syllabus-90-days.svg',
  metaTitle: '90-Day Exam Study Plan and Final-Week Checklist',
  metaDescription: 'Split 90 days into syllabus coverage, topic practice, full mocks, and a seven-day revision plan you can adjust to your exam and schedule.',
  content: `
    <p class="text-lg leading-relaxed mb-6">Use this 90-day plan to organise syllabus coverage, practice, and revision. Begin with the latest official syllabus and question pattern for the exam you are taking. Write down how many study sessions you can realistically complete each week, then assign work to those sessions.</p>

    <h2 class="${heading}">Days 1–30 · Build a topic list and find gaps</h2>
    <p class="mb-4">List the official syllabus topics and mark each as new, familiar, or ready for timed practice. Try a short diagnostic set across the major sections. Use the results to find gaps you can name, such as mixing up subnet boundaries or making arithmetic errors in time-and-work problems.</p>
    <p class="mb-4">For each weak topic, read the concept, solve an example with notes, then solve a new problem from memory. Mark a topic ready only when you can explain your method and repeat it on a different question.</p>

    <h2 class="${heading}">Days 31–60 · Practise by topic and review mistakes</h2>
    <p class="mb-4">Alternate between a weak topic and a topic that you already know. Include a short mixed set each week so you can practise identifying the method before solving. Record the mistakes you repeat and schedule a retest after a break.</p>
    <p class="mb-4">For example, with six weekly sessions you could allocate three to weak topics, one to a mixed set, one to reviewing mistakes, and one to a retest. Change that split if your results reveal a bigger gap elsewhere.</p>

    <h2 class="${heading}">Days 61–83 · Run timed mocks and fix what slows you down</h2>
    <p class="mb-4">Use the timing, marking, and permitted materials in your exam instructions. After each mock, review wrong answers, lucky guesses, and questions that took too long. Compare performance on similar sets and revise one or two recurring errors before the next mock.</p>
    <p class="mb-4">Use the <a class="text-primary-700 underline" href="/blog/rahuls-strategy">mock-test review guide</a> to build an error log and turn each mistake into a specific practice task.</p>

    <h2 id="final-week-checklist" class="scroll-mt-28 ${heading}">Days 84–90 · Final-week revision checklist</h2>
    <ul class="list-disc pl-5 space-y-3 mb-4">
      <li><strong>Seven to five days before the exam.</strong> Pick the topics you will revise. Rework mistakes from your error log, review formulas and definitions, and use short mixed sets to check what you can recall.</li>
      <li><strong>Four to three days before.</strong> Decide whether another full mock will answer a specific question, such as whether your pacing works. If you take one, leave time to review it. A short targeted set may better suit a single weak topic.</li>
      <li><strong>Two days before.</strong> Check the instructions for your admit card, identification, reporting time, centre, and permitted items. Write down the route and travel time.</li>
      <li><strong>Day before.</strong> Pack the required items, review a short set of notes, and leave time for rest.</li>
    </ul>
    <p class="mb-4">This schedule can move with your exam date. Keep the diagnostic, mistake review, and final logistics checks even if you have fewer than 90 days.</p>
  `,
};

