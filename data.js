/*
 * All portfolio content lives here. Edit this file; nothing else needs to change.
 */
window.PORTFOLIO = {
  name: "brick_bread",

  // One string per paragraph.
  about: [
    "Hi, I'm brick_bread. I build and run Minecraft servers: the plugins players use, and the machines underneath them.",
    "I'm co-owner and lead developer of UnstableMC, a network open to Java, Bedrock and console players. I write its custom plugins and look after the server it runs on.",
    "It started when a server I used to play on shut down. I made my own, brickSMP, to replace it, and that's what pulled me into Minecraft development.",
    "Since December 2026 I've also worked in sales at Sylant, a Minecraft and VPS hosting company, helping server owners find hosting that fits what they're building.",
  ],

  // Optional per project: when, address (plain text), links ([label, url] pairs).
  projects: [
    {
      name: "UnstableMC",
      when: "2026 – present",
      description: "A Minecraft network for Java, Bedrock and console players. I'm co-owner and lead developer: I write its custom plugins and run the infrastructure. It's self-hosted, with every game server in its own Docker container, managed through a panel.",
      tags: ["Java", "Skript", "Docker", "Linux"],
      address: "play.unstablemc.gg",
      links: [["discord", "https://discord.gg/joinunstable"]],
    },
    {
      name: "brickSMP",
      when: "2024 – 2026",
      description: "My first server, started after a server I used to play on shut down. It's what got me into Minecraft development.",
      tags: ["Minecraft", "Server ops"],
    },
  ],

  skills: [
    ["languages", ["Java", "Python", "C#", "Skript", "JavaScript"]],
    ["minecraft", ["Paper", "Folia", "Velocity", "Minestom", "Bedrock"]],
    ["infra", ["Linux", "Docker", "nginx", "Tailscale", "MariaDB"]],
    ["web", ["TypeScript", "HTML/CSS", "Astro"]],
  ],

  experience: [
    {
      when: "Dec 2026 – present",
      title: "Sales Manager",
      place: "Sylant",
      points: [
        "Help server owners choose the right Minecraft or VPS plan for what they're running.",
        "Bring hands-on experience from running UnstableMC to conversations about hardware, performance and setup.",
      ],
    },
    {
      when: "Sep 2026 – present",
      title: "Co-owner & Lead Developer",
      place: "UnstableMC",
      points: [
        "Write the network's custom plugins.",
        "Run the self-hosted infrastructure it lives on.",
      ],
    },
    {
      when: "2024 – 2026",
      title: "Owner",
      place: "brickSMP",
      points: ["Built and ran my first server; where I learned Minecraft development."],
    },
  ],

  // Leave empty to hide the education section.
  education: [],

  contact: [
    ["email", "brick_bbread@proton.me", "mailto:brick_bbread@proton.me"],
    ["github", "github.com/Brick-Bread", "https://github.com/Brick-Bread"],
    // No link: shown as plain text.
    ["discord", "brick_bread"],
  ],
};
