/* ==========================================================================
   Systems & OS Dashboard — shared script.js
   Detects the current page and initializes only what's needed.
   ========================================================================== */

/* ============================== Storage helpers ========================= */
const THEME_KEY = "os-dashboard-theme"; // shared across all pages

function loadJSON(key, fallback){
  try{
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  }catch(e){ return fallback; }
}
function saveJSON(key, value){
  try{ localStorage.setItem(key, JSON.stringify(value)); }catch(e){ /* ignore quota errors */ }
}
function uid(){
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function slugify(str){
  return str.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
function escapeHtml(str){
  return String(str ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

/* ================================ Theme =================================== */
function initTheme(){
  const themeToggle = document.getElementById("themeToggle");
  const themeLabel = document.getElementById("themeLabel");

  function applyTheme(theme){
    document.documentElement.setAttribute("data-theme", theme);
    if(themeLabel) themeLabel.textContent = theme === "dark" ? "Light mode" : "Dark mode";
  }

  let savedTheme = localStorage.getItem(THEME_KEY);
  if(!savedTheme){
    savedTheme = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  applyTheme(savedTheme);

  if(themeToggle){
    themeToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "dark" ? "light" : "dark";
      applyTheme(next);
      localStorage.setItem(THEME_KEY, next);
    });
  }

  // Keep theme in sync if changed from another tab/page
  window.addEventListener("storage", e => {
    if(e.key === THEME_KEY && e.newValue) applyTheme(e.newValue);
  });
}

/* ============================== Navigation ================================ */
function initNav(){
  const path = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-links a").forEach(link => {
    const href = link.getAttribute("href");
    if(href === path || (path === "" && href === "index.html")){
      link.classList.add("current");
    }
  });
}

/* =========================================================================
   Reusable "levels" engine — used by both the Learning Roadmap
   (index.html) and the OS Development Tracker (os-project.html).
   ========================================================================= */

/**
 * Builds an expandable/searchable list of "level" cards from a DATA array.
 * @param {Object} cfg
 *   cfg.container      - DOM node to render into
 *   cfg.data            - array of level objects {phase?, id, title, sub, groups:[{name?, items:[{t, gate?}]}]}
 *   cfg.storageKey      - localStorage key for this dataset
 *   cfg.showGate        - whether to render GATE tags + GATE filter
 *   cfg.showStatus      - whether to render a status dropdown per topic
 *   cfg.els             - object of related DOM elements (progressCount, progressPct, progressFill, searchInput, gateToggle, expandAll, collapseAll, resetBtn)
 */
function buildLevelsEngine(cfg){
  const { container, data, storageKey, showGate, showStatus, els } = cfg;
  const STATUSES = ["Not Started", "Learning", "Building", "Testing", "Finished", "Needs Refactor"];

  let state = loadJSON(storageKey, {});
  function persist(){ saveJSON(storageKey, state); }

  let lastPhase = null;
  data.forEach(level => {
    if(level.phase && level.phase !== lastPhase){
      const label = document.createElement("div");
      label.className = "phase-label";
      label.textContent = level.phase;
      container.appendChild(label);
      lastPhase = level.phase;
    }

    const det = document.createElement("details");
    det.className = "level";
    det.dataset.levelId = level.id;

    const summary = document.createElement("summary");
    summary.innerHTML = `
      <div class="level-head-left">
        <span class="level-title">${escapeHtml(level.title)}</span>
        <span class="level-sub">${escapeHtml(level.sub || "")}</span>
      </div>
      <div class="level-head-right">
        <span class="level-progress" data-level-progress="${level.id}">0/0</span>
        <span class="chev">▶</span>
      </div>`;
    det.appendChild(summary);

    const topicsWrap = document.createElement("div");
    topicsWrap.className = "topics";

    level.groups.forEach(group => {
      if(group.name){
        const gname = document.createElement("div");
        gname.className = "topic-group-name";
        gname.textContent = group.name;
        topicsWrap.appendChild(gname);
      }
      group.items.forEach((item, idx) => {
        const topicId = `${level.id}__${(group.name || "g")}__${idx}__${item.t}`.replace(/\s+/g, "_");
        const row = document.createElement("div");
        row.className = "topic";
        row.dataset.topicId = topicId;
        row.dataset.searchText = item.t.toLowerCase();
        row.dataset.gate = item.gate ? "1" : "0";

        const checked = !!state[topicId];
        if(checked) row.classList.add("checked");

        const statusKey = topicId + "__status";
        const status = showStatus ? (state[statusKey] || "Not Started") : null;

        row.innerHTML = `
          <input type="checkbox" id="chk_${topicId}" ${checked ? "checked" : ""}>
          <label for="chk_${topicId}">${escapeHtml(item.t)}${item.gate ? '<span class="gate-tag">GATE</span>' : ""}</label>
          ${showStatus ? `<select class="status-select" data-topic-id="${topicId}" data-status="${status}">
            ${STATUSES.map(s => `<option value="${s}" ${s === status ? "selected" : ""}>${s}</option>`).join("")}
          </select>` : ""}`;

        topicsWrap.appendChild(row);
      });
    });

    det.appendChild(topicsWrap);
    container.appendChild(det);
  });

  /* ---- checkbox events ---- */
  container.addEventListener("change", e => {
    if(e.target.matches('input[type="checkbox"]')){
      const row = e.target.closest(".topic");
      const topicId = row.dataset.topicId;
      state[topicId] = e.target.checked;
      row.classList.toggle("checked", e.target.checked);

      if(showStatus){
        const select = row.querySelector(".status-select");
        const statusKey = topicId + "__status";
        if(e.target.checked && state[statusKey] !== "Finished"){
          state[statusKey] = "Finished";
          select.value = "Finished";
          select.dataset.status = "Finished";
        }else if(!e.target.checked && state[statusKey] === "Finished"){
          state[statusKey] = "Not Started";
          select.value = "Not Started";
          select.dataset.status = "Not Started";
        }
      }

      persist();
      updateProgress();
    }

    if(showStatus && e.target.matches(".status-select")){
      const topicId = e.target.dataset.topicId;
      const row = e.target.closest(".topic");
      const newStatus = e.target.value;
      state[topicId + "__status"] = newStatus;
      e.target.dataset.status = newStatus;

      const checkbox = row.querySelector('input[type="checkbox"]');
      const shouldCheck = newStatus === "Finished";
      if(checkbox.checked !== shouldCheck){
        checkbox.checked = shouldCheck;
        state[topicId] = shouldCheck;
        row.classList.toggle("checked", shouldCheck);
      }

      persist();
      updateProgress();
    }
  });

  /* ---- progress ---- */
  function updateProgress(){
    let doneTotal = 0, countedTotal = 0;
    container.querySelectorAll(".level").forEach(det => {
      const rows = det.querySelectorAll(".topic");
      let done = 0, count = 0;
      rows.forEach(r => {
        count++;
        if(r.querySelector('input[type="checkbox"]').checked) done++;
      });
      doneTotal += done; countedTotal += count;
      const badge = det.querySelector(`[data-level-progress="${det.dataset.levelId}"]`);
      if(badge) badge.textContent = `${done}/${count}`;
    });
    if(els.progressCount) els.progressCount.textContent = `${doneTotal} / ${countedTotal} topics`;
    const pct = countedTotal ? Math.round((doneTotal / countedTotal) * 100) : 0;
    if(els.progressPct) els.progressPct.textContent = `${pct}%`;
    if(els.progressFill) els.progressFill.style.width = pct + "%";
    return { doneTotal, countedTotal, pct };
  }
  updateProgress();

  /* ---- search + gate filter ---- */
  let gateOnly = false;
  function applyFilters(q){
    container.querySelectorAll(".level").forEach(det => {
      let anyVisible = false;
      det.querySelectorAll(".topic").forEach(row => {
        const matchesText = !q || row.dataset.searchText.includes(q);
        const matchesGate = !gateOnly || row.dataset.gate === "1";
        const visible = matchesText && matchesGate;
        row.classList.toggle("hidden", !visible);
        if(visible) anyVisible = true;
      });
      det.classList.toggle("hidden", !anyVisible);
      if(anyVisible && (q || gateOnly)) det.open = true;
    });
  }

  if(els.searchInput){
    els.searchInput.addEventListener("input", () => {
      applyFilters(els.searchInput.value.trim().toLowerCase());
    });
  }
  if(showGate && els.gateToggle){
    els.gateToggle.addEventListener("click", () => {
      gateOnly = !gateOnly;
      els.gateToggle.classList.toggle("active", gateOnly);
      applyFilters(els.searchInput ? els.searchInput.value.trim().toLowerCase() : "");
    });
  }

  /* ---- expand / collapse ---- */
  if(els.expandAll){
    els.expandAll.addEventListener("click", () => {
      container.querySelectorAll(".level").forEach(d => d.open = true);
    });
  }
  if(els.collapseAll){
    els.collapseAll.addEventListener("click", () => {
      container.querySelectorAll(".level").forEach(d => d.open = false);
    });
  }

  /* ---- reset ---- */
  if(els.resetBtn){
    els.resetBtn.addEventListener("click", () => {
      if(!confirm("Clear all saved progress? This can't be undone.")) return;
      state = {};
      persist();
      container.querySelectorAll('.topic input[type="checkbox"]').forEach(inp => inp.checked = false);
      container.querySelectorAll(".topic").forEach(r => r.classList.remove("checked"));
      if(showStatus){
        container.querySelectorAll(".status-select").forEach(sel => {
          sel.value = "Not Started";
          sel.dataset.status = "Not Started";
        });
      }
      updateProgress();
    });
  }

  return { state, persist, updateProgress };
}

/* =========================================================================
   PAGE: Learning Roadmap (index.html)
   ========================================================================= */
function initRoadmapPage(){
  // gate:1 marks topics that appear in the official GATE 2026 CS & IT syllabus (IIT Guwahati).
  const DATA = [
    {phase:"Phase 1 · foundations", id:"l0", title:"Level 0 — Prerequisites", sub:"Math, logic, data structures, algorithms", groups:[
      {name:"Binary mathematics", items:[
        {t:"Decimal ↔ binary",gate:1},{t:"Binary arithmetic",gate:1},{t:"Hexadecimal",gate:1},{t:"Octal",gate:1},
        {t:"Two's complement",gate:1},{t:"Signed vs unsigned",gate:1},{t:"Bit masking"},{t:"Bit shifting"}]},
      {name:"Logic", items:[
        {t:"Boolean algebra",gate:1},{t:"Karnaugh maps",gate:1},{t:"Logic gates",gate:1},{t:"Truth tables",gate:1},
        {t:"Combinational circuits",gate:1},{t:"Sequential circuits",gate:1}]},
      {name:"Data structures", items:[
        {t:"Arrays",gate:1},{t:"Linked lists",gate:1},{t:"Stacks",gate:1},{t:"Queues",gate:1},{t:"Trees",gate:1},
        {t:"BST",gate:1},{t:"AVL"},{t:"Heaps",gate:1},{t:"Hash tables",gate:1},{t:"Graphs",gate:1}]},
      {name:"Algorithms", items:[
        {t:"Sorting",gate:1},{t:"Searching",gate:1},{t:"DFS",gate:1},{t:"BFS",gate:1},
        {t:"Dynamic programming",gate:1},{t:"Greedy",gate:1},{t:"Divide and conquer",gate:1}]}
    ]},
    {phase:"Phase 1 · foundations", id:"l1", title:"Level 1 — Programming", sub:"C mastery and x86-64 assembly", groups:[
      {name:"C programming", items:[
        {t:"Recursion",gate:1},{t:"Variables"},{t:"Memory layout"},{t:"Functions"},{t:"Pointers"},{t:"Arrays"},{t:"Strings"},
        {t:"Structures"},{t:"Unions"},{t:"Enums"},{t:"Typedef"},{t:"Macros"},{t:"Bit fields"},{t:"Dynamic memory"},
        {t:"Function pointers"},{t:"Volatile"},{t:"Static"},{t:"Const"},{t:"Memory alignment"}]},
      {name:"C projects", items:[
        {t:"Calculator"},{t:"Memory allocator"},{t:"String library"},{t:"Linked list library"},
        {t:"Hash table"},{t:"Mini shell"}]},
      {name:"Assembly (x86-64 NASM)", items:[
        {t:"CPU registers"},{t:"Instruction set"},{t:"Flags register"},{t:"Calling convention"},{t:"Interrupts"},
        {t:"Stack"},{t:"Procedure calls"},{t:"System calls"},{t:"SIMD basics"}]},
      {name:"Assembly projects", items:[
        {t:"Print hello"},{t:"Calculator"},{t:"Bootloader"},{t:"Memory copy"},{t:"String functions"}]}
    ]},
    {phase:"Phase 1 · foundations", id:"l2", title:"Level 2 — Computer architecture", sub:"CPU, memory, bus, interrupts, storage", groups:[
      {name:"CPU", items:[
        {t:"ALU",gate:1},{t:"CU",gate:1},{t:"Registers",gate:1},{t:"Cache",gate:1},{t:"Pipeline",gate:1},
        {t:"Branch prediction"},{t:"Superscalar"},{t:"SIMD"},{t:"Out-of-order execution"}]},
      {name:"Memory", items:[
        {t:"SRAM"},{t:"DRAM"},{t:"EEPROM"},{t:"Flash"},{t:"Virtual memory",gate:1},
        {t:"Cache levels",gate:1},{t:"TLB"}]},
      {name:"Instruction set", items:[{t:"x86"},{t:"x86-64"},{t:"ARM"},{t:"RISC-V"}]},
      {name:"Bus", items:[{t:"PCIe"},{t:"ISA"},{t:"Memory bus"},{t:"DMA",gate:1}]},
      {name:"Interrupt system", items:[{t:"IRQ"},{t:"PIC"},{t:"APIC"},{t:"IOAPIC"}]},
      {name:"Storage", items:[{t:"HDD"},{t:"SSD"},{t:"NVMe"},{t:"SATA"}]},
      {name:"GPU basics", items:[{t:"Framebuffer"},{t:"VRAM"},{t:"Rendering pipeline"}]}
    ]},
    {phase:"Phase 2 · theory and tools", id:"l3", title:"Level 3 — Operating system theory", sub:"Processes, scheduling, memory, filesystems", groups:[
      {items:[
        {t:"Process",gate:1},{t:"Thread",gate:1},{t:"Scheduling",gate:1},{t:"Deadlock",gate:1},
        {t:"Synchronization",gate:1},{t:"Mutex",gate:1},{t:"Semaphore",gate:1},{t:"Spinlock"},
        {t:"Paging",gate:1},{t:"Segmentation",gate:1},{t:"Virtual memory",gate:1},{t:"Swapping",gate:1},
        {t:"File systems",gate:1},{t:"Kernel architecture"},{t:"System calls",gate:1},{t:"IPC",gate:1},
        {t:"Signals"},{t:"Context switching",gate:1},{t:"Memory protection",gate:1},{t:"NUMA"},{t:"Security"}]}
    ]},
    {phase:"Phase 2 · theory and tools", id:"l4", title:"Level 4 — Linux", sub:"Shell, tools, kernel modules", groups:[
      {items:[
        {t:"Commands"},{t:"Filesystem"},{t:"Permissions"},{t:"Users"},{t:"Groups"},{t:"Shell scripting"},
        {t:"Cron"},{t:"Systemd"},{t:"Networking"},{t:"Package managers"},{t:"Kernel modules"},
        {t:"Process management"},{t:"GDB"},{t:"Valgrind"},{t:"Strace"},{t:"Ltrace"}]},
      {name:"Projects", items:[{t:"Write bash scripts"},{t:"Write daemons"},{t:"Compile Linux kernel"}]}
    ]},
    {phase:"Phase 2 · theory and tools", id:"l5", title:"Level 5 — Toolchain", sub:"Build and debug tools you'll live in", groups:[
      {items:[
        {t:"Git"},{t:"Make"},{t:"CMake"},{t:"NASM"},{t:"GCC"},{t:"Clang"},{t:"LLDB"},{t:"GDB"},
        {t:"QEMU"},{t:"Bochs"},{t:"GRUB"},{t:"Objdump"},{t:"Readelf"},{t:"Hexdump"},{t:"Binutils"}]}
    ]},
    {phase:"Phase 3 · boot and kernel core", id:"l6", title:"Level 6 — Boot process", sub:"Power to user programs, step by step", groups:[
      {name:"Sequence", items:[
        {t:"Power"},{t:"BIOS"},{t:"POST"},{t:"Boot device"},{t:"MBR / GPT"},{t:"Bootloader"},
        {t:"Protected mode"},{t:"Long mode"},{t:"Kernel"},{t:"Init"},{t:"User programs"}]},
      {name:"Concepts", items:[{t:"BIOS"},{t:"UEFI"},{t:"Boot sectors"},{t:"ELF"},{t:"PE"},{t:"Executable loading"}]}
    ]},
    {phase:"Phase 3 · boot and kernel core", id:"l7", title:"Level 7 — Bootloader", sub:"Write your own", groups:[
      {items:[
        {t:"Real mode"},{t:"Protected mode"},{t:"Long mode"},{t:"A20 line"},{t:"GDT"},{t:"IDT"},
        {t:"Paging"},{t:"Loading ELF"},{t:"Passing boot information"}]},
      {name:"Projects", items:[{t:"Print text"},{t:"Load second stage"},{t:"Jump into C"}]}
    ]},
    {phase:"Phase 3 · boot and kernel core", id:"l8", title:"Level 8 — Kernel basics", sub:"Entry, init, console, panic handling", groups:[
      {items:[
        {t:"Kernel entry"},{t:"Kernel initialization"},{t:"Console output"},{t:"Kernel panic"},
        {t:"Logging"},{t:"Assertions"},{t:"Serial output"}]},
      {name:"Projects", items:[{t:"Text console"},{t:"Colored output"},{t:"Kernel logger"}]}
    ]},
    {phase:"Phase 3 · boot and kernel core", id:"l9", title:"Level 9 — Interrupts", sub:"ISR, IDT, timer, keyboard, faults", groups:[
      {items:[
        {t:"ISR"},{t:"IRQ"},{t:"IDT"},{t:"PIC"},{t:"APIC"},{t:"Timer"},{t:"Keyboard"},{t:"Mouse"},{t:"RTC"},
        {t:"Exception handling"},{t:"Double fault"},{t:"Page fault"},{t:"General protection fault"}]},
      {name:"Projects", items:[{t:"Keyboard driver"},{t:"Timer driver"},{t:"Mouse driver"}]}
    ]},
    {phase:"Phase 3 · boot and kernel core", id:"l10", title:"Level 10 — Memory management", sub:"Physical and virtual memory managers", groups:[
      {items:[
        {t:"Physical memory manager"},{t:"Bitmap allocator"},{t:"Buddy allocator"},{t:"Virtual memory"},
        {t:"Page tables"},{t:"Page fault handler"},{t:"Heap"},{t:"kmalloc()"},{t:"malloc()"},
        {t:"Memory protection"},{t:"Copy-on-write"}]},
      {name:"Projects", items:[{t:"Memory allocator"},{t:"Kernel heap"}]}
    ]},
    {phase:"Phase 4 · drivers and services", id:"l11", title:"Level 11 — Drivers", sub:"Talk to hardware directly", groups:[
      {items:[
        {t:"Text mode"},{t:"Framebuffer"},{t:"Keyboard"},{t:"Mouse"},{t:"Serial port"},{t:"ATA"},{t:"SATA"},
        {t:"NVMe"},{t:"USB"},{t:"Audio"},{t:"Network card"},{t:"PCI"},{t:"ACPI"},{t:"Power management"}]}
    ]},
    {phase:"Phase 4 · drivers and services", id:"l12", title:"Level 12 — Filesystems", sub:"Disk layout to your own filesystem", groups:[
      {items:[
        {t:"Disk layout"},{t:"Partitions"},{t:"FAT12"},{t:"FAT16"},{t:"FAT32"},{t:"EXT2"},{t:"EXT4"},
        {t:"NTFS (read only)"},{t:"Your own filesystem"},{t:"VFS"},{t:"Caching"},{t:"Buffer cache"}]},
      {name:"Projects", items:[{t:"Read files"},{t:"Create files"},{t:"Directory listing"}]}
    ]},
    {phase:"Phase 4 · drivers and services", id:"l13", title:"Level 13 — Processes", sub:"Scheduler, fork, exec, signals", groups:[
      {items:[
        {t:"Task structures"},{t:"Scheduler"},{t:"Round robin"},{t:"Priority scheduler"},{t:"Context switch"},
        {t:"Fork"},{t:"Exec"},{t:"Wait"},{t:"Signals"},{t:"Threads",gate:1},{t:"TLS"}]},
      {name:"Projects", items:[{t:"Run multiple programs"}]}
    ]},
    {phase:"Phase 4 · drivers and services", id:"l14", title:"Level 14 — Userspace", sub:"Loader, libc, shell", groups:[
      {items:[
        {t:"Loader"},{t:"ELF loader"},{t:"Dynamic linking"},{t:"System calls",gate:1},{t:"LibC"},
        {t:"Shell"},{t:"Environment variables"}]},
      {name:"Projects", items:[{t:"Terminal"},{t:"Mini bash"}]}
    ]},
    {phase:"Phase 5 · networking and graphics", id:"l15", title:"Level 15 — Networking", sub:"Ethernet up to sockets and DNS", groups:[
      {items:[
        {t:"Ethernet",gate:1},{t:"ARP",gate:1},{t:"IPv4",gate:1},{t:"IPv6"},{t:"TCP",gate:1},{t:"UDP",gate:1},
        {t:"DHCP",gate:1},{t:"DNS",gate:1},{t:"HTTP",gate:1},{t:"Sockets",gate:1},{t:"Routing",gate:1},{t:"Firewalls"}]},
      {name:"Projects", items:[{t:"Ping"},{t:"HTTP client"},{t:"Simple browser"}]}
    ]},
    {phase:"Phase 5 · networking and graphics", id:"l16", title:"Level 16 — Graphics", sub:"Framebuffer to a full desktop", groups:[
      {items:[
        {t:"Framebuffer"},{t:"Double buffering"},{t:"Window system"},{t:"GUI toolkit"},{t:"Font rendering"},
        {t:"PNG loading"},{t:"Mouse cursor"},{t:"Window manager"},{t:"Desktop"},{t:"Compositor"}]},
      {name:"Projects", items:[{t:"Calculator"},{t:"Paint"},{t:"File explorer"}]}
    ]},
    {phase:"Phase 6 · hardening and scale", id:"l17", title:"Level 17 — Security", sub:"Permissions, ASLR, sandboxing", groups:[
      {items:[
        {t:"Users"},{t:"Groups"},{t:"Permissions"},{t:"Capabilities"},{t:"Encryption"},{t:"Hashing"},
        {t:"Secure boot"},{t:"ASLR"},{t:"DEP"},{t:"Stack canaries"},{t:"Sandboxing"},{t:"Kernel isolation"}]}
    ]},
    {phase:"Phase 6 · hardening and scale", id:"l18", title:"Level 18 — Advanced topics", sub:"SMP, virtualization, journaling", groups:[
      {items:[
        {t:"SMP"},{t:"Multicore scheduling"},{t:"Virtualization"},{t:"Hypervisor"},{t:"Containers"},
        {t:"Filesystem journaling"},{t:"Power management"},{t:"Suspend"},{t:"Hibernate"},{t:"UEFI runtime"},
        {t:"Dynamic drivers"},{t:"Package manager"},{t:"Module loader"},{t:"Hot plugging"}]}
    ]},
    {phase:"Phase 7 · make it a product", id:"l19", title:"Level 19 — Build your own ecosystem", sub:"Compiler, shell, GUI toolkit, desktop", groups:[
      {items:[
        {t:"Compiler",gate:1},{t:"Linker"},{t:"Shell"},{t:"Package manager"},{t:"Filesystem"},{t:"Text editor"},
        {t:"Terminal emulator"},{t:"GUI toolkit"},{t:"Window manager"},{t:"Desktop environment"},{t:"App store (optional)"}]}
    ]},
    {phase:"Phase 7 · make it a product", id:"l20", title:"Level 20 — Polish", sub:"Installer, recovery, SDK, docs", groups:[
      {items:[
        {t:"Installer"},{t:"Recovery mode"},{t:"Boot splash"},{t:"Settings app"},{t:"File manager"},
        {t:"Package updates"},{t:"Documentation"},{t:"Developer SDK"},{t:"API documentation"}]}
    ]},
    {phase:"Bonus · side projects", id:"sp", title:"Side projects", sub:"Do these before or alongside the matching level", groups:[
      {name:"Programming", items:[
        {t:"Custom memory allocator (malloc/free)"},{t:"Dynamic array (vector)"},{t:"Hash map"},
        {t:"Thread pool"},{t:"Logging library"}]},
      {name:"Computer systems", items:[
        {t:"CHIP-8 emulator"},{t:"Game Boy emulator (optional)"},{t:"Virtual machine"},{t:"Simple assembler"},
        {t:"ELF parser"},{t:"Hex editor"},{t:"Disassembler"}]},
      {name:"Operating systems", items:[
        {t:"Mini shell"},{t:"Toy filesystem"},{t:"Bootloader"},{t:"Process scheduler simulator"},
        {t:"Page replacement simulator"},{t:"File cache simulator"}]},
      {name:"Networking", items:[
        {t:"TCP chat application"},{t:"HTTP server"},{t:"HTTP client"},{t:"DNS resolver"},{t:"Packet sniffer"}]},
      {name:"Compilers", items:[
        {t:"Lexer",gate:1},{t:"Parser",gate:1},{t:"Interpreter"},{t:"Bytecode VM"},{t:"Tiny compiler"}]}
    ]}
  ];

  buildLevelsEngine({
    container: document.getElementById("levelsContainer"),
    data: DATA,
    storageKey: "learning-roadmap-data",
    showGate: true,
    showStatus: false,
    els: {
      progressCount: document.getElementById("progressCount"),
      progressPct: document.getElementById("progressPct"),
      progressFill: document.getElementById("progressFill"),
      searchInput: document.getElementById("searchInput"),
      gateToggle: document.getElementById("gateToggle"),
      expandAll: document.getElementById("expandAll"),
      collapseAll: document.getElementById("collapseAll"),
      resetBtn: document.getElementById("resetBtn")
    }
  });
}

/* =========================================================================
   PAGE: OS Development Tracker (os-project.html)
   ========================================================================= */
function initOsProjectPage(){
  const DATA = [
    {id:"setup", title:"Project Setup", sub:"Name, repo, structure, docs", groups:[
      {items:[
        {t:"Choose OS Name"},{t:"Create Git Repository"},{t:"Create Folder Structure"},{t:"Documentation"},
        {t:"Project Goals"},{t:"Coding Standards"},{t:"Logo (optional)"}]}
    ]},
    {id:"boot", title:"Boot", sub:"BIOS/UEFI to kernel entry", groups:[
      {items:[
        {t:"Boot from BIOS"},{t:"Boot from UEFI"},{t:"Display Text"},{t:"Load Second Stage"},
        {t:"Protected Mode"},{t:"Long Mode"},{t:"Enter Kernel"}]}
    ]},
    {id:"kernel", title:"Kernel", sub:"Entry, output, panic, logging", groups:[
      {items:[
        {t:"Kernel Entry"},{t:"Kernel Main"},{t:"VGA Text Output"},{t:"Serial Output"},
        {t:"Console"},{t:"Panic Screen"},{t:"Logging"}]}
    ]},
    {id:"memory", title:"Memory", sub:"Physical, virtual, heap", groups:[
      {items:[
        {t:"Detect RAM"},{t:"Physical Memory Manager"},{t:"Bitmap Allocator"},{t:"Kernel Heap"},
        {t:"Paging"},{t:"Virtual Memory"},{t:"kmalloc()"},{t:"free()"}]}
    ]},
    {id:"interrupts", title:"Interrupts", sub:"GDT, IDT, ISR, IRQ", groups:[
      {items:[
        {t:"GDT"},{t:"IDT"},{t:"ISR"},{t:"IRQ"},{t:"Timer"},{t:"Keyboard Interrupt"},{t:"Mouse Interrupt"}]}
    ]},
    {id:"drivers", title:"Drivers", sub:"Hardware I/O", groups:[
      {items:[
        {t:"VGA Driver"},{t:"Keyboard Driver"},{t:"Mouse Driver"},{t:"Serial Driver"},
        {t:"ATA Driver"},{t:"PCI Scan"},{t:"ACPI"}]}
    ]},
    {id:"fs", title:"File System", sub:"Disk read to your own FS", groups:[
      {items:[
        {t:"Read Disk"},{t:"FAT12"},{t:"FAT32"},{t:"Directories"},{t:"Read Files"},
        {t:"Write Files"},{t:"Delete Files"},{t:"Own Filesystem"}]}
    ]},
    {id:"processes", title:"Processes", sub:"Scheduler, threads, IPC", groups:[
      {items:[
        {t:"Scheduler"},{t:"Context Switch"},{t:"Processes"},{t:"Threads"},{t:"IPC"}]}
    ]},
    {id:"userspace", title:"Userspace", sub:"Loader, syscalls, shell", groups:[
      {items:[
        {t:"ELF Loader"},{t:"Run First Program"},{t:"System Calls"},{t:"LibC"},{t:"Shell"}]}
    ]},
    {id:"networking", title:"Networking", sub:"Ethernet to HTTP", groups:[
      {items:[
        {t:"Ethernet"},{t:"ARP"},{t:"IPv4"},{t:"ICMP (Ping)"},{t:"UDP"},{t:"TCP"},{t:"HTTP"}]}
    ]},
    {id:"graphics", title:"Graphics", sub:"Framebuffer to GUI toolkit", groups:[
      {items:[
        {t:"Framebuffer"},{t:"Mouse Cursor"},{t:"Window Manager"},{t:"Desktop"},{t:"GUI Toolkit"}]}
    ]},
    {id:"apps", title:"Applications", sub:"Built-in userland apps", groups:[
      {items:[
        {t:"Terminal"},{t:"Calculator"},{t:"Text Editor"},{t:"File Explorer"},{t:"Image Viewer"}]}
    ]},
    {id:"polish", title:"Polish", sub:"Installer, recovery, docs", groups:[
      {items:[
        {t:"Boot Splash"},{t:"Installer"},{t:"Recovery Mode"},{t:"Settings"},
        {t:"Documentation"},{t:"API Documentation"}]}
    ]}
  ];

  const MILESTONES = [
    "Boots in QEMU", "Prints \"Hello World\"", "Keyboard Works", "Memory Manager Works",
    "First User Program", "Read Files", "Multitasking", "GUI", "Internet Access", "Daily Usable"
  ];

  const STORAGE_KEY = "os-project-data";

  const engine = buildLevelsEngine({
    container: document.getElementById("levelsContainer"),
    data: DATA,
    storageKey: STORAGE_KEY,
    showGate: false,
    showStatus: true,
    els: {
      progressCount: document.getElementById("progressCount"),
      progressPct: document.getElementById("progressPct"),
      progressFill: document.getElementById("progressFill"),
      searchInput: document.getElementById("searchInput"),
      expandAll: document.getElementById("expandAll"),
      collapseAll: document.getElementById("collapseAll"),
      resetBtn: null // reset handled below, combined with milestones
    }
  });

  /* ---- milestones (rendered + saved into the same os-project-data state) ---- */
  const milestonesContainer = document.getElementById("milestonesContainer");
  if(milestonesContainer){
    MILESTONES.forEach(text => {
      const id = "milestone__" + slugify(text);
      const checked = !!engine.state[id];

      const row = document.createElement("div");
      row.className = "milestone" + (checked ? " checked" : "");
      row.dataset.milestoneId = id;
      row.innerHTML = `
        <input type="checkbox" id="chk_${id}" ${checked ? "checked" : ""}>
        <label for="chk_${id}">${escapeHtml(text)}</label>`;
      milestonesContainer.appendChild(row);
    });

    milestonesContainer.addEventListener("change", e => {
      if(!e.target.matches('input[type="checkbox"]')) return;
      const row = e.target.closest(".milestone");
      const id = row.dataset.milestoneId;
      engine.state[id] = e.target.checked;
      row.classList.toggle("checked", e.target.checked);
      engine.persist();
    });
  }

  /* ---- combined reset (topics + milestones) ---- */
  const resetBtn = document.getElementById("resetBtn");
  if(resetBtn){
    resetBtn.addEventListener("click", () => {
      if(!confirm("Clear all saved OS project progress? This can't be undone.")) return;
      saveJSON(STORAGE_KEY, {});
      Object.keys(engine.state).forEach(k => delete engine.state[k]);
      document.querySelectorAll('.topic input[type="checkbox"]').forEach(inp => inp.checked = false);
      document.querySelectorAll(".topic").forEach(r => r.classList.remove("checked"));
      document.querySelectorAll(".status-select").forEach(sel => {
        sel.value = "Not Started";
        sel.dataset.status = "Not Started";
      });
      document.querySelectorAll('.milestone input[type="checkbox"]').forEach(inp => inp.checked = false);
      document.querySelectorAll(".milestone").forEach(r => r.classList.remove("checked"));
      engine.updateProgress();
    });
  }
}

/* =========================================================================
   PAGE: Development Journal (journal.html)
   ========================================================================= */
function initJournalPage(){
  const STORAGE_KEY = "os-journal-data";
  const listEl = document.getElementById("journalList");
  const searchInput = document.getElementById("journalSearch");
  const emptyState = document.getElementById("journalEmpty");
  const form = document.getElementById("journalForm");
  const formTitle = document.getElementById("journalFormTitle");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const exportBtn = document.getElementById("exportBtn");
  const importInput = document.getElementById("importInput");
  const entryCountEl = document.getElementById("entryCount");

  let entries = loadJSON(STORAGE_KEY, []);
  let editingId = null;

  function persist(){ saveJSON(STORAGE_KEY, entries); }

  function resetForm(){
    form.reset();
    editingId = null;
    formTitle.textContent = "New session entry";
    cancelEditBtn.style.display = "none";
    document.getElementById("entryDate").valueAsDate = new Date();
  }

  function nextSessionNumber(){
    return entries.length ? Math.max(...entries.map(e => Number(e.session) || 0)) + 1 : 1;
  }

  form.addEventListener("submit", e => {
    e.preventDefault();
    const data = {
      id: editingId || uid(),
      date: document.getElementById("entryDate").value,
      session: document.getElementById("entrySession").value,
      timeSpent: document.getElementById("entryTime").value,
      goal: document.getElementById("entryGoal").value.trim(),
      implemented: document.getElementById("entryImplemented").value.trim(),
      bugs: document.getElementById("entryBugs").value.trim(),
      bugFix: document.getElementById("entryBugFix").value.trim(),
      learned: document.getElementById("entryLearned").value.trim(),
      nextSteps: document.getElementById("entryNext").value.trim(),
      updatedAt: new Date().toISOString()
    };

    if(editingId){
      const idx = entries.findIndex(en => en.id === editingId);
      if(idx !== -1) entries[idx] = data;
    }else{
      entries.unshift(data);
    }

    persist();
    renderList();
    resetForm();
  });

  cancelEditBtn.addEventListener("click", resetForm);

  function renderList(filterQuery){
    const q = (filterQuery || "").trim().toLowerCase();
    listEl.innerHTML = "";

    const filtered = entries.filter(en => {
      if(!q) return true;
      const haystack = [en.goal, en.implemented, en.bugs, en.bugFix, en.learned, en.nextSteps, en.date, en.session]
        .join(" ").toLowerCase();
      return haystack.includes(q);
    });

    entryCountEl.textContent = `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;

    if(filtered.length === 0){
      emptyState.style.display = "block";
      emptyState.textContent = entries.length === 0
        ? "No journal entries yet. Log your first development session above."
        : "No entries match your search.";
      return;
    }
    emptyState.style.display = "none";

    filtered
      .slice()
      .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.updatedAt || "").localeCompare(a.updatedAt || ""))
      .forEach(en => {
        const card = document.createElement("div");
        card.className = "entry-card";
        card.dataset.id = en.id;

        const fields = [
          ["Goal", en.goal], ["What was implemented", en.implemented],
          ["Bugs encountered", en.bugs], ["How the bug was fixed", en.bugFix],
          ["What I learned", en.learned], ["Next steps", en.nextSteps]
        ];

        card.innerHTML = `
          <div class="entry-head">
            <div>
              <div class="entry-title">Session ${escapeHtml(en.session || "?")}</div>
              <div class="entry-meta">${escapeHtml(en.date || "No date")} · ${escapeHtml(en.timeSpent || "—")}</div>
            </div>
            <div class="entry-actions">
              <button data-action="edit">Edit</button>
              <button data-action="delete" class="danger">Delete</button>
            </div>
          </div>
          ${fields.map(([label, value]) => `
            <div class="entry-field">
              <div class="entry-field-label">${label}</div>
              <div class="entry-field-value">${value ? escapeHtml(value) : '<span class="entry-empty">—</span>'}</div>
            </div>`).join("")}
        `;
        listEl.appendChild(card);
      });
  }

  listEl.addEventListener("click", e => {
    const btn = e.target.closest("button[data-action]");
    if(!btn) return;
    const card = e.target.closest(".entry-card");
    const id = card.dataset.id;
    const entry = entries.find(en => en.id === id);
    if(!entry) return;

    if(btn.dataset.action === "delete"){
      if(!confirm("Delete this journal entry? This can't be undone.")) return;
      entries = entries.filter(en => en.id !== id);
      persist();
      renderList(searchInput.value);
    }

    if(btn.dataset.action === "edit"){
      editingId = id;
      document.getElementById("entryDate").value = entry.date || "";
      document.getElementById("entrySession").value = entry.session || "";
      document.getElementById("entryTime").value = entry.timeSpent || "";
      document.getElementById("entryGoal").value = entry.goal || "";
      document.getElementById("entryImplemented").value = entry.implemented || "";
      document.getElementById("entryBugs").value = entry.bugs || "";
      document.getElementById("entryBugFix").value = entry.bugFix || "";
      document.getElementById("entryLearned").value = entry.learned || "";
      document.getElementById("entryNext").value = entry.nextSteps || "";
      formTitle.textContent = `Editing session ${entry.session || ""}`;
      cancelEditBtn.style.display = "inline-block";
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  searchInput.addEventListener("input", () => renderList(searchInput.value));

  /* ---- export ---- */
  exportBtn.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `os-journal-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });

  /* ---- import ---- */
  importInput.addEventListener("change", () => {
    const file = importInput.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try{
        const imported = JSON.parse(reader.result);
        if(!Array.isArray(imported)) throw new Error("Invalid format");
        const mode = confirm("Click OK to merge with existing entries, or Cancel to replace all entries.")
          ? "merge" : "replace";

        const normalized = imported.map(en => ({ ...en, id: en.id || uid() }));
        if(mode === "merge"){
          const existingIds = new Set(entries.map(en => en.id));
          normalized.forEach(en => {
            if(existingIds.has(en.id)) en.id = uid();
            entries.push(en);
          });
        }else{
          entries = normalized;
        }
        persist();
        renderList(searchInput.value);
        alert(`Imported ${normalized.length} ${normalized.length === 1 ? "entry" : "entries"}.`);
      }catch(err){
        alert("Could not import file: invalid JSON journal export.");
      }
      importInput.value = "";
    };
    reader.readAsText(file);
  });

  /* ---- init ---- */
  document.getElementById("entrySession").value = nextSessionNumber();
  document.getElementById("entryDate").valueAsDate = new Date();
  cancelEditBtn.style.display = "none";
  renderList();
}

/* ============================== Boot sequence ============================= */
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initNav();

  if(document.getElementById("levelsContainer") && document.body.dataset.page === "roadmap"){
    initRoadmapPage();
  }else if(document.getElementById("levelsContainer") && document.body.dataset.page === "os-project"){
    initOsProjectPage();
  }else if(document.body.dataset.page === "journal"){
    initJournalPage();
  }
});
