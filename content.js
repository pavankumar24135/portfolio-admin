/* ==========================================================================
   content.js - saved by admin.html on 2026-11-29 12:38
   ========================================================================== */

window.CONTENT = {
  "profile": {
    "name": "Valluru Venkata Pavan Kumar",
    "firstName": "Pavan Kumar",
    "role": "CSE Student · Cybersecurity (Red Team)",
    "eyebrow": "Open to internships & collaborations",
    "tagline": "I break things to understand them — then build them better.",
    "lede": "Computer Science undergraduate at <strong>Amrita Vishwa Vidyapeetham, Nagercoil</strong>. My focus is <strong>cybersecurity and red teaming</strong> — thinking like an attacker to find where a system breaks before someone else does. I also build machine learning, networking and systems projects, and I have a year of hands-on experience in the <strong>stock market</strong>.",
    "location": "Nagercoil, Tamil Nadu, India",
    "photo": "profile.jpg",
    "status": "Studying",
    "github": "https://github.com/pavankumar24135",
    "linkedin": "https://www.linkedin.com/in/valluru-venkata-pavan-kumar-053539390"
  },
  "stats": [
    {
      "value": "11",
      "label": "public repos"
    },
    {
      "value": "6",
      "label": "certificates"
    },
    {
      "value": "2",
      "label": "live demos"
    },
    {
      "value": "1yr",
      "label": "stock market"
    }
  ],
  "about": {
    "paragraphs": [
      "I'm a third-year <strong>Computer Science and Engineering</strong> student at Amrita Vishwa Vidyapeetham's Nagercoil campus. My main interest is <strong>cybersecurity — specifically red teaming</strong>: understanding how systems fail, how attackers chain small weaknesses together, and how to document that clearly enough that it gets fixed.",
      "That curiosity started with networking. I built a packet sniffer to see what actually crosses the wire, a deep autoencoder to catch fraudulent transactions, and a Dijkstra planner for Hyderabad's metro. I like projects that end in something you can run, measure and break.",
      "Outside the terminal I follow and study the <strong>stock market</strong> — around a year of hands-on experience reading charts, tracking sectors and managing risk. I'm also usually reading security write-ups, tinkering with microcontrollers, or working through a functional programming puzzle in Haskell."
    ],
    "pills": [
      "Red Teaming",
      "Penetration Testing",
      "Network Security",
      "Stock Markets",
      "Systems Programming"
    ],
    "facts": [
      {
        "k": "Location",
        "v": "Nagercoil, Tamil Nadu, India"
      },
      {
        "k": "Degree",
        "v": "B.Tech CSE"
      },
      {
        "k": "Batch",
        "v": "2024 – 2028"
      },
      {
        "k": "Roll no.",
        "v": "NC.SC.U4CSE24135"
      },
      {
        "k": "Focus",
        "v": "Cybersecurity · Red Team"
      },
      {
        "k": "Markets",
        "v": "1 year experience"
      },
      {
        "k": "Status",
        "v": "Studying",
        "dot": true
      }
    ]
  },
  "skills": [
    {
      "title": "Languages",
      "icon": "code",
      "colors": [
        "#34d399",
        "#22d3ee"
      ],
      "items": [
        "Python",
        "C",
        "C++",
        "Java",
        "Haskell",
        "JavaScript",
        "SQL",
        "Bash"
      ]
    },
    {
      "title": "Cybersecurity & Red Teaming",
      "icon": "shield",
      "colors": [
        "#f472b6",
        "#a78bfa"
      ],
      "note": "Actively learning and practising",
      "items": [
        "Kali Linux",
        "Nmap",
        "Burp Suite",
        "Wireshark",
        "Metasploit",
        "OSINT",
        "OWASP Top 10",
        "Privilege escalation"
      ]
    },
    {
      "title": "Networking & Systems",
      "icon": "network",
      "colors": [
        "#22d3ee",
        "#3b82f6"
      ],
      "items": [
        "Scapy",
        "TCP/IP",
        "DNS",
        "ARP",
        "Packet analysis",
        "Npcap",
        "Linux",
        "Flask"
      ]
    },
    {
      "title": "Tools & Platforms",
      "icon": "wrench",
      "colors": [
        "#fbbf24",
        "#f97316"
      ],
      "items": [
        "Git",
        "GitHub",
        "VS Code",
        "Streamlit",
        "Vercel",
        "VirtualBox",
        "Docker"
      ]
    }
  ],
  "coursework": [
    "Neural Networks & Deep Learning",
    "Design & Analysis of Algorithms",
    "Operating Systems",
    "Computer Networks",
    "DBMS",
    "Cyber Physical Systems",
    "Data Structures",
    "Functional Programming"
  ],
  "interests": [
    "Red teaming",
    "Stock markets · 1 year",
    "Security research",
    "IoT & microcontrollers",
    "Functional programming"
  ],
  "projects": [
    {
      "title": "Crop Recommendation System",
      "desc": "Recommends the best crop from soil and climate readings. Benchmarks four classifiers — logistic regression, decision tree, random forest and SVM — then serves the winner behind a Streamlit interface.",
      "tags": [
        "scikit-learn",
        "Streamlit",
        "Pandas"
      ],
      "cat": "python",
      "lang": "Python",
      "color": "#3776ab",
      "featured": true,
      "source": "https://github.com/pavankumar24135/crop-recommendation-ml",
      "demo": ""
    },
    {
      "title": "Network Packet Sniffer & Traffic Analyzer",
      "desc": "Real-time packet capture built on Scapy with a Flask dashboard: TCP/UDP/DNS/ICMP/ARP decoding, protocol distribution charts, IP and port search, plus CSV export for up to 1,000 packets.",
      "tags": [
        "Scapy",
        "Flask",
        "Npcap"
      ],
      "cat": "python",
      "lang": "Python",
      "color": "#3776ab",
      "featured": true,
      "source": "https://github.com/pavankumar24135/Network_Packet_Sniffer_Analyzer_Pro",
      "demo": "https://network-packet-sniffer-analyzer.vercel.app"
    },
    {
      "title": "Credit Card Fraud Detection",
      "desc": "Anomaly detection with a deep stacked autoencoder (29→24→16→12→6→…→29) trained only on normal transactions. Reconstruction error plus a tuned threshold produce a per-transaction fraud risk score.",
      "tags": [
        "PyTorch",
        "Autoencoders",
        "NumPy"
      ],
      "cat": "python",
      "lang": "Python",
      "color": "#3776ab",
      "featured": true,
      "source": "https://github.com/pavankumar24135/credit-card-fraud-detection-autoencoder",
      "demo": ""
    },
    {
      "title": "AcousticPay",
      "desc": "A browser-based payments experiment that explores acoustic (sound) data transfer between devices — a contactless handshake that needs no network at all.",
      "tags": [
        "HTML",
        "Web Audio",
        "Vercel"
      ],
      "cat": "web",
      "lang": "HTML",
      "color": "#e34f26",
      "featured": false,
      "source": "https://github.com/pavankumar24135/acousticpay",
      "demo": "https://acousticpay.vercel.app"
    },
    {
      "title": "Metro Route Planner",
      "desc": "Shortest-path planner across 56 Hyderabad metro stations using Dijkstra's algorithm. Built as the Design & Analysis of Algorithms mini project, with O(V²) time complexity documented in the report.",
      "tags": [
        "Graphs",
        "Dijkstra",
        "DAA"
      ],
      "cat": "cpp",
      "lang": "C++",
      "color": "#00599c",
      "featured": false,
      "source": "https://github.com/pavankumar24135/Metro-Route-Planner-DAA",
      "demo": ""
    },
    {
      "title": "File System Simulation",
      "desc": "A miniature file system written in C on top of standard file handling: create, write, read, delete and list files, all persisted to disk.",
      "tags": [
        "C",
        "File I/O",
        "Systems"
      ],
      "cat": "cpp",
      "lang": "C",
      "color": "#a8b9cc",
      "featured": false,
      "source": "https://github.com/pavankumar24135/file-system-c",
      "demo": ""
    },
    {
      "title": "CV Builder",
      "desc": "A lightweight resume builder that runs entirely in the browser — fill in your details, preview the layout and export a clean CV without any backend.",
      "tags": [
        "HTML",
        "JavaScript",
        "CSS"
      ],
      "cat": "web",
      "lang": "HTML",
      "color": "#e34f26",
      "featured": false,
      "source": "https://github.com/pavankumar24135/CV-Builder",
      "demo": ""
    },
    {
      "title": "HTML Chat Application",
      "desc": "A browser chat client backed by a Java server — sockets on one side, a plain HTML interface on the other.",
      "tags": [
        "Java",
        "Sockets",
        "HTML"
      ],
      "cat": "java",
      "lang": "Java",
      "color": "#b07219",
      "featured": false,
      "source": "https://github.com/pavankumar24135/HTML-Chat-Application-Using-Java",
      "demo": ""
    },
    {
      "title": "Sudoku Solver",
      "desc": "A functional Sudoku solver that reads a 9×9 grid from a text file, validates every constraint, then fills the empty cells and prints the solved board.",
      "tags": [
        "Haskell",
        "Recursion",
        "Backtracking"
      ],
      "cat": "haskell",
      "lang": "Haskell",
      "color": "#5e5086",
      "featured": false,
      "source": "https://github.com/pavankumar24135/haskell-sudoku-solver",
      "demo": ""
    },
    {
      "title": "Eco-Sense Plant Monitor",
      "desc": "An Arduino-based plant health monitoring system that reads soil and environmental sensors and reports the conditions in real time.",
      "tags": [
        "Arduino",
        "Sensors",
        "IoT"
      ],
      "cat": "hardware",
      "lang": "Arduino",
      "color": "#00979d",
      "featured": false,
      "source": "https://github.com/pavankumar24135/Eco-Sense-Smart-Arduino-Based-Plant-Health-Monitoring-System",
      "demo": ""
    },
    {
      "title": "Website Blocker",
      "desc": "A Python utility that blocks distracting sites by rewriting the system hosts file on a schedule — my Cyber Physical Systems mini project.",
      "tags": [
        "Python",
        "Networking",
        "Automation"
      ],
      "cat": "python",
      "lang": "Python",
      "color": "#3776ab",
      "featured": false,
      "source": "https://github.com/pavankumar24135/Website-Blocker-Using-Python-23CSE101_CPS_Mini_Project-",
      "demo": ""
    }
  ],
  "certificates": [
    {
      "title": "Generative AI & Large Language Models",
      "issuer": "Amrita School of Computing, Nagercoil · MeitY, Govt. of India",
      "desc": "Four-day intensive bootcamp on generative AI and large language models, organised by the Department of CSE.",
      "year": "2026",
      "icon": "cap",
      "file": "certificates/generative-ai-bootcamp.pdf"
    },
    {
      "title": "DataForge Hackathon 2026",
      "issuer": "Kharagpur Data Analytics Group · IIT Kharagpur",
      "desc": "Certificate of participation in DataForge 2026, a data science hackathon run by IIT Kharagpur with pathway and rime.",
      "year": "2026",
      "icon": "star",
      "file": "certificates/dataforge-2026.pdf"
    },
    {
      "title": "Adobe University Hackathon",
      "issuer": "Adobe · via Unstop",
      "desc": "Certificate of participation in the Adobe University Hackathon, issued 9 August 2026.",
      "year": "2026",
      "icon": "badge",
      "file": "certificates/adobe-hackathon.pdf"
    },
    {
      "title": "Evaluathon 2026 — Project Expo",
      "issuer": "Amrita Vishwa Vidyapeetham, Nagercoil Campus",
      "desc": "Participated in the Mega Students Project Expo held on 31 August 2026, presenting a working technical project.",
      "year": "2026",
      "icon": "building",
      "file": "certificates/evaluathon-2026.pdf"
    },
    {
      "title": "Codesprint 2026 — Competitive Programming",
      "issuer": "ICPC Club · Amrita Vishwa Vidyapeetham, Nagercoil",
      "desc": "Competitive programming contest held on 6 March 2026, judged on problem solving, algorithms and coding under time pressure.",
      "year": "2026",
      "icon": "code",
      "file": "certificates/certificates.pdf#page=1"
    },
    {
      "title": "Tantrotsav — Game Design Gladiator",
      "issuer": "Amrita Vishwa Vidyapeetham, Chennai · National Level Tech Fest",
      "desc": "Participated in the Game Design Gladiator event at Tantrotsav, the 4th edition national tech fest, on 18–19 February 2026.",
      "year": "2026",
      "icon": "gamepad",
      "file": "certificates/certificates.pdf#page=2"
    }
  ],
  "education": [
    {
      "date": "2024 — 2028",
      "title": "B.Tech, Computer Science & Engineering",
      "org": "Amrita Vishwa Vidyapeetham · Nagercoil, Tamil Nadu",
      "desc": "Coursework across algorithms, operating systems, computer networks, DBMS, cyber-physical systems and deep learning, with a strong emphasis on building working systems rather than slideware."
    },
    {
      "date": "Ongoing",
      "title": "Self-directed projects",
      "org": "GitHub · 11 public repositories",
      "desc": "Applied machine learning, network tooling and systems programming — every project built end to end, from dataset to interface."
    }
  ],
  "contact": [
    {
      "label": "Phone",
      "value": "+91 85198 59189",
      "href": "tel:+918519859189",
      "icon": "phone"
    },
    {
      "label": "Personal email",
      "value": "pavankumarcollage@gmail.com",
      "href": "mailto:pavankumarcollage@gmail.com",
      "icon": "mail"
    },
    {
      "label": "College email",
      "value": "nc.sc.u4cse24135@nc.students.amrita.edu",
      "href": "mailto:nc.sc.u4cse24135@nc.students.amrita.edu",
      "icon": "cap"
    },
    {
      "label": "GitHub",
      "value": "@pavankumar24135",
      "href": "https://github.com/pavankumar24135",
      "icon": "github"
    },
    {
      "label": "LinkedIn",
      "value": "Valluru Venkata Pavan Kumar",
      "href": "https://www.linkedin.com/in/valluru-venkata-pavan-kumar-053539390",
      "icon": "linkedin"
    },
    {
      "label": "Instagram",
      "value": "@pavan09_05",
      "href": "https://www.instagram.com/pavan09_05",
      "icon": "instagram"
    }
  ],
  "contactNote": "Based in <strong>Nagercoil, Tamil Nadu</strong> · Available for remote internships and open-source work.",
  "site": {
    "publicLabel": "V.V.Pavan kumar.portfolio.com",
    "adminLabel": "Valluru.Venkata.Pavankumar.admin.portfololio.com"
  }
};
