const START_GOLD = 750;

const REFERENCE = {
    health: 690,
    armor: 38,
    magicResist: 32
};

export function initSandbox(root, items, scenarios) {
    const itemById = Object.fromEntries(
        items.map(item => [item.id, item])
    );

    const scenarioById = Object.fromEntries(
        scenarios.map(s => [s.id, s])
    );

    let currentChampion = null;
    let inventory = [null, null, null];
    let enemyIndex = 0;
    let pendingItem = null;
    let notice = "";

    const announcement = document.createElement("div");
    announcement.className = "sr-only";
    announcement.setAttribute("role", "status");
    announcement.setAttribute("aria-live", "polite");
    announcement.setAttribute("aria-atomic", "true");

    root.after(announcement);

    function setChampion(champion) {
        currentChampion = champion;
        inventory = [null, null, null];
        enemyIndex = 0;
        pendingItem = null;
        notice = "";
        render();
    }

    function calculate() {
        const base = scenarioById[currentChampion.id];
        const enemy = scenarios[enemyIndex];

        const equipped = inventory
            .filter(Boolean)
            .map(id => itemById[id]);

        const total = field =>
            equipped.reduce(
                (sum, item) => sum + item[field],
                0
            );

        const spent = total("cost");
        const health = base.health + total("health");
        const armor = base.armor + total("armor");
        const magicResist = base.magicResist + total("magicResist");

        const resistanceKey = enemy.type === "magic"
            ? "magicResist"
            : "armor";

        const resistance = enemy.type === "magic"
            ? magicResist
            : armor;

        const normalizedRaw =
            enemy.rawDamage *
            (base.health / REFERENCE.health) *
            ((100 + base[resistanceKey]) /
             (100 + REFERENCE[resistanceKey]));

        const damage = Math.round(
            normalizedRaw * 100 / (100 + resistance)
        );

        const remaining = Math.max(0, health - damage);

        const baselineDamage = Math.round(
            normalizedRaw * 100 / (100 + base[resistanceKey])
        );

        const baselineRemaining = Math.max(
            0,
            base.health - baselineDamage
        );

        const damagePrevented = Math.max(
            0,
            baselineDamage - damage
        );

        const reductionPercent = baselineDamage > 0
            ? Math.round(damagePrevented / baselineDamage * 100)
            : 0;

        const countered = equipped.some(
            item => item[resistanceKey] > 0
        );

        const boostedHealth = equipped.some(
            item => item.health > 0
        );

        return {
            base,
            enemy,
            equipped,
            health,
            armor,
            magicResist,
            spent,
            gold: START_GOLD - spent,
            normalizedRaw,
            damage,
            remaining,
            baselineDamage,
            baselineRemaining,
            damagePrevented,
            reductionPercent,
            countered,
            boostedHealth,
            resistanceKey
        };
    }

    function el(tag, className = "", value) {
        const node = document.createElement(tag);

        if (className) {
            node.className = className;
        }

        if (value !== undefined) {
            node.textContent = value;
        }

        return node;
    }

    function itemImage(item) {
        const image = el("img", "item-icon");
        image.src = `assets/items/${item.id}.png`;
        image.alt = "";
        image.draggable = false;
        return image;
    }

    function section(name) {
        const box = el("section", "sandbox-panel");
        box.append(el("h3", "", name));
        return box;
    }

    function selectEnemy(index) {
        enemyIndex = index;
        pendingItem = null;
        notice = "";
        render();
    }

    function remove(slot) {
        inventory[slot] = null;
        pendingItem = null;
        notice = "Item removed; gold refunded.";
        render();
    }

    function equip(id, slot) {
        if (!itemById[id] || slot < 0 || slot >= inventory.length) {
            return;
        }

        const next = [...inventory];
        const oldSlot = next.indexOf(id);

        if (oldSlot !== -1) {
            next[oldSlot] = null;
        }

        next[slot] = id;

        const cost = next.reduce((sum, itemId) => {
            return sum + (itemId ? itemById[itemId].cost : 0);
        }, 0);

        if (cost > START_GOLD) {
            notice =
                `Not enough gold. ${itemById[id].name} costs ` +
                `${itemById[id].cost} gold. You have ` +
                `${calculate().gold} gold left; this combination ` +
                `costs ${cost}.`;
        } else {
            inventory = next;
            notice = "";
        }

        pendingItem = null;
        render();
    }

    function damageRow(label, damage, health, remaining, scale) {
        const row = el("div", "damage-row");
        const heading = el("div", "damage-row-heading");

        heading.append(
            el("span", "", label),
            el("strong", "", `${damage} damage`)
        );

        const track = el("div", "threat-track");

        const fill = el(
            "div",
            "threat-fill" + (remaining > 0 ? " safe" : "")
        );

        fill.style.width = `${damage / scale * 100}%`;

        const marker = el("div", "health-marker");
        marker.style.left = `${health / scale * 100}%`;
        marker.title = `${health} HP`;

        track.setAttribute("role", "img");

        track.setAttribute(
            "aria-label",
            `${label}: ${damage} incoming damage against ${health} HP. ` +
            (remaining > 0
                ? `Survives with ${remaining} HP.`
                : "Defeated.")
        );

        track.append(fill, marker);

        row.append(
            heading,
            track,
            el("small", "muted", `${health} HP threshold`)
        );

        return row;
    }

    function render() {
        if (!currentChampion) {
            root.textContent = "Choose a champion to begin.";
            return;
        }

        if (!scenarioById[currentChampion.id]) {
            root.textContent =
                "No practice statistics are available for this champion.";
            return;
        }

        const r = calculate();
        const playerName = currentChampion.name;

        const title = document.getElementById("sandbox-intro-title");
        const description = document.getElementById("sandbox-intro-desc");

        if (title) {
            title.textContent =
                `Practice Scenario: ${playerName} vs ${r.enemy.name}`;
        }

        if (description) {
            description.textContent =
                `Playing as ${playerName}. Defend against ` +
                `${r.enemy.name}'s ${r.enemy.type} practice attack ` +
                `using defensive items.`;
        }

        const activeElement = document.activeElement;

        const focusKey = root.contains(activeElement)
            ? activeElement.dataset.focusKey
            : null;

        const detailsWereOpen =
            root.querySelector(".calculation-details")?.open || false;

        root.replaceChildren();

        const bar = el("div", "sandbox-topbar");
        const badge = el("div", "sandbox-player-badge");

        const playerImage = el("img", "sandbox-player-img");
        playerImage.src = `assets/images/${currentChampion.id}.jpg`;
        playerImage.alt = `${playerName} portrait`;

        badge.append(
            playerImage,
            el(
                "span",
                "",
                `PLAYING AS ${playerName.toUpperCase()} · ` +
                `VS ${r.enemy.name.toUpperCase()} · LEVEL 1`
            )
        );

        const reset = el("button", "", "Reset Scenario");
        reset.type = "button";
        reset.dataset.focusKey = "reset";

        reset.addEventListener("click", () => {
            inventory = [null, null, null];
            enemyIndex = 0;
            pendingItem = null;
            notice = "Scenario reset.";
            render();
        });

        bar.append(badge, reset);
        root.append(bar);

        const threat = section("Incoming Threat");
        const enemyHeader = el("div", "enemy-header");

        const portrait = el("img", "enemy-portrait");
        portrait.src = `assets/images/${r.enemy.id}.jpg`;
        portrait.alt = `${r.enemy.name} portrait`;

        const enemyText = el("div", "enemy-labels");

        enemyText.append(
            el("h4", "", `${r.enemy.name} — ${r.enemy.role}`)
        );

        const term = el(
            "button",
            "jargon-term",
            `${r.enemy.type} damage`
        );

        term.type = "button";
        term.dataset.focusKey = "damage-term";
        term.setAttribute("aria-expanded", "false");

        const tooltip = el(
            "span",
            "inline-tooltip",
            r.enemy.type === "magic"
                ? "Magic damage is reduced by Magic Resist."
                : "Physical damage is reduced by Armor."
        );

        tooltip.hidden = true;
        tooltip.id = "damage-type-tooltip";

        term.setAttribute("aria-controls", tooltip.id);

        term.addEventListener("click", () => {
            tooltip.hidden = !tooltip.hidden;

            term.setAttribute(
                "aria-expanded",
                String(!tooltip.hidden)
            );
        });

        enemyText.append(term, tooltip);

        const controls = el("div", "enemy-controls");

        const label = el(
            "label",
            "enemy-select-label",
            "Choose opponent"
        );

        label.htmlFor = "enemy-picker";

        const picker = el("select", "enemy-select");
        picker.id = "enemy-picker";
        picker.dataset.focusKey = "enemy-picker";

        for (const scenario of scenarios) {
            const option = el("option", "", scenario.name);
            option.value = scenario.id;
            picker.append(option);
        }

        picker.value = r.enemy.id;

        picker.addEventListener("change", () => {
            const index = scenarios.findIndex(
                s => s.id === picker.value
            );

            if (index !== -1) {
                selectEnemy(index);
            }
        });

        const switchButton = el("button", "", "Switch Enemy");
        switchButton.type = "button";
        switchButton.dataset.focusKey = "switch-enemy";

        switchButton.addEventListener("click", () => {
            selectEnemy((enemyIndex + 1) % scenarios.length);
        });

        controls.append(label, picker, switchButton);
        enemyHeader.append(portrait, enemyText, controls);
        threat.append(enemyHeader);

        threat.append(
            el(
                "p",
                "",
                `${r.enemy.name}: ${r.damage} ${r.enemy.type} ` +
                `damage incoming · ${playerName} has ${r.health} HP`
            )
        );

        const comparison = el("div", "damage-comparison");

        const maxBonusHealth = items.reduce(
            (sum, item) => sum + Math.max(0, item.health),
            0
        );

        const scale = Math.max(
            1,
            r.baselineDamage,
            r.base.health + maxBonusHealth
        ) * 1.08;

        comparison.append(
            damageRow(
                "Without equipment",
                r.baselineDamage,
                r.base.health,
                r.baselineRemaining,
                scale
            ),
            damageRow(
                "With current equipment",
                r.damage,
                r.health,
                r.remaining,
                scale
            )
        );

        const comparisonSummary = el(
            "div",
            "comparison-summary"
        );

        const damageSaved = el(
            "strong",
            r.damagePrevented > 0 ? "outcome-safe" : "muted",
            `${r.damagePrevented} damage prevented ` +
            `(${r.reductionPercent}%)`
        );

        comparisonSummary.append(damageSaved);

        if (r.health > r.base.health) {
            comparisonSummary.append(
                el(
                    "span",
                    "outcome-health",
                    `+${r.health - r.base.health} bonus HP`
                )
            );
        }

        comparisonSummary.append(
            el(
                "small",
                "health-legend",
                "Gold marker = health threshold"
            )
        );

        comparison.append(comparisonSummary);

        threat.append(
            comparison,
            el(
                "strong",
                "threat-status",
                r.remaining > 0
                    ? `${playerName} survives with ${r.remaining} HP`
                    : `${playerName} would be defeated (0 HP)`
            )
        );

        root.append(threat);

        const slots = section("Active Inventory");

        slots.append(
            el(
                "p",
                "muted",
                `Gold remaining: ${r.gold} / ${START_GOLD}. ` +
                "Click an item, then a slot, or drag an item onto a slot."
            )
        );

        const grid = el("div", "inventory-grid");

        inventory.forEach((id, index) => {
            const item = id ? itemById[id] : null;

            const slot = el(
                "button",
                "inventory-slot",
                item
                    ? `${item.name}\nClick to remove`
                    : `Slot ${index + 1}\nDrop item here`
            );

            slot.type = "button";
            slot.dataset.slot = String(index);
            slot.dataset.focusKey = `slot-${index}`;

            if (item) {
                const effectiveness = item[r.resistanceKey] > 0
                    ? "Reduces damage"
                    : item.health > 0
                        ? "Adds health"
                        : "Wrong damage type";

                slot.replaceChildren(
                    itemImage(item),
                    el("strong", "", item.name),
                    el("span", "", item.description),
                    el("small", "effectiveness-label", effectiveness),
                    el(
                        "small",
                        "",
                        pendingItem
                            ? "Click to replace"
                            : "Click to remove"
                    )
                );

                slot.setAttribute(
                    "aria-label",
                    `Slot ${index + 1}: ${item.name}. ` +
                    `${item.description}. ${effectiveness}. ` +
                    (pendingItem
                        ? `Activate to equip ${itemById[pendingItem].name}.`
                        : "Activate to remove.")
                );

                slot.draggable = true;
                slot.classList.add("filled");

                slot.classList.add(
                    item[r.resistanceKey] > 0
                        ? "counter"
                        : item.health > 0
                            ? "health-item"
                            : "ineffective"
                );

                slot.addEventListener("dragstart", event => {
                    event.dataTransfer.setData("text/plain", id);
                    event.dataTransfer.effectAllowed = "move";
                });
            } else {
                slot.setAttribute(
                    "aria-label",
                    `Slot ${index + 1}: Empty. ` +
                    (pendingItem
                        ? `Activate to equip ${itemById[pendingItem].name}.`
                        : "Select an item or drop an item here.")
                );
            }

            slot.addEventListener("click", () => {
                if (pendingItem) {
                    equip(pendingItem, index);
                } else if (item) {
                    remove(index);
                }
            });

            slot.addEventListener("dragover", event => {
                event.preventDefault();
            });

            slot.addEventListener("drop", event => {
                event.preventDefault();

                equip(
                    event.dataTransfer.getData("text/plain"),
                    index
                );
            });

            grid.append(slot);
        });

        slots.append(grid);

        const inventoryFeedback = el(
            "p",
            "inventory-feedback",
            notice || "Select or drag an item to equip it."
        );

        if (notice.startsWith("Not enough gold")) {
            inventoryFeedback.classList.add("caution");
        }

        slots.append(inventoryFeedback);

        slots.append(
            el(
                "p",
                "muted",
                "Item border guide: Green = reduces incoming damage. " +
                "Yellow = adds health without reducing damage. " +
                "Red = does not reduce this damage type."
            )
        );

        slots.append(
            el(
                "p",
                "muted",
                `Health: ${r.health} · Armor: ${r.armor} · ` +
                `Magic Resist: ${r.magicResist} · ` +
                `Remaining HP: ${r.remaining}`
            )
        );

        root.append(slots);

        const bench = section("Choose an Item");
        const benchGrid = el("div", "item-grid");

        for (const item of items) {
            const equipped = inventory.includes(item.id);

            const card = el(
                "button",
                "item-card" +
                (pendingItem === item.id ? " selected" : "")
            );

            card.type = "button";
            card.dataset.focusKey = `item-${item.id}`;
            card.draggable = !equipped;

            card.setAttribute(
                "aria-pressed",
                String(pendingItem === item.id)
            );

            card.append(
                itemImage(item),
                el("strong", "", item.name),
                el("span", "", `${item.description} · ${item.cost} Gold`),
                el(
                    "small",
                    "",
                    equipped
                        ? "Equipped — click its slot to remove"
                        : "Click or drag to equip"
                )
            );

            card.addEventListener("click", () => {
                if (equipped) {
                    pendingItem = null;

                    notice =
                        `Already equipped: ${item.name}. ` +
                        "Click its slot to remove it.";
                } else {
                    pendingItem =
                        pendingItem === item.id ? null : item.id;

                    notice = pendingItem
                        ? `Choose a slot for ${item.name}.`
                        : "";
                }

                render();
            });

            card.addEventListener("dragstart", event => {
                if (equipped) {
                    event.preventDefault();
                    return;
                }

                event.dataTransfer.setData(
                    "text/plain",
                    item.id
                );

                event.dataTransfer.effectAllowed = "move";
            });

            benchGrid.append(card);
        }

        bench.append(benchGrid);

        bench.addEventListener("dragover", event => {
            event.preventDefault();
        });

        bench.addEventListener("drop", event => {
            event.preventDefault();

            const index = inventory.indexOf(
                event.dataTransfer.getData("text/plain")
            );

            if (index !== -1) {
                remove(index);
            }
        });

        root.append(bench);

        const feedback = section("Combat Feedback");
        const message = el("div", "combat-message");

        const outcome = r.remaining > 0
            ? `${playerName} survives with ${r.remaining} HP.`
            : `${playerName} does not survive (${r.remaining} HP).`;

        if (r.equipped.length === 0) {
            message.textContent =
                `${r.enemy.name} deals ${r.enemy.type} practice damage. ` +
                `Equip defensive items to see whether ${playerName} survives.`;
        } else {
            const phrases = [];

            if (r.countered) {
                phrases.push(
                    r.enemy.type === "magic"
                        ? "Magic Resist reduces the incoming magic damage."
                        : "Armor reduces the incoming physical damage."
                );
            }

            if (r.boostedHealth) {
                phrases.push(
                    "Ruby Crystal increases health without reducing " +
                    "the incoming damage."
                );
            }

            const ineffective = r.equipped.some(
                item =>
                    item[r.resistanceKey] <= 0 &&
                    item.health <= 0
            );

            if (ineffective) {
                phrases.push(
                    r.enemy.type === "magic"
                        ? "Armor does not reduce this magic damage."
                        : "Magic Resist does not reduce this physical damage."
                );
            }

            message.textContent =
                `${phrases.join(" ")} ${outcome}`;

            if (r.remaining > 0) {
                message.classList.add("success");
            } else {
                message.classList.add("caution");
            }
        }

        feedback.append(message);
        root.append(feedback);

        const details = el("details", "calculation-details");
        details.open = detailsWereOpen;

        const summary = el(
            "summary",
            "",
            "How is damage calculated?"
        );

        summary.dataset.focusKey = "calculation-details";

        details.append(summary);

        details.append(
            el(
                "p",
                "",
                `Training hit: ${Math.round(r.normalizedRaw)} raw damage. ` +
                "Damage after resistance = raw damage × 100 / " +
                "(100 + relevant resistance). " +
                `Health after hit = max(0, ${r.health} − ${r.damage}) = ` +
                `${r.remaining}.`
            )
        );

        root.append(details);

        root.append(
            el(
                "p",
                "muted study-note",
                "Damage values are simplified for learning purposes " +
                "and do not represent actual in-game ability damage."
            )
        );

        if (focusKey) {
            const nextFocus = Array.from(
                root.querySelectorAll("[data-focus-key]")
            ).find(node => node.dataset.focusKey === focusKey);

            nextFocus?.focus({ preventScroll: true });
        }

        announcement.textContent = notice
            ? `${notice} ${outcome}`
            : `${r.enemy.name}. ${r.gold} gold remaining. ` +
              `${r.damagePrevented} damage prevented. ${outcome}`;
    }

    render();
    return setChampion;
}