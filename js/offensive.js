const START_GOLD = 1000;
const BASE_DAMAGE = 200;
const AD_SCALING = 2;
const AP_SCALING = 1.5;
const TARGET_HEALTH_MULTIPLIER = 1.07;

export function initOffensive(root, items, defensiveItems, scenarios) {
    const itemById = Object.fromEntries(
        items.map(item => [item.id, item])
    );

    const defenseById = Object.fromEntries(
        defensiveItems.map(item => [item.id, item])
    );

    let currentChampion = null;
    let inventory = [null, null, null];
    let enemyIndex = 0;
    let enemyEquipment = "";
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
        enemyEquipment = "";
        pendingItem = null;
        notice = "";
        render();
    }

    function calculate() {
        const enemy = scenarios[enemyIndex];

        const attackType =
            currentChampion.damage === "Physical Attacker"
                ? "physical"
                : "magic";

        const equipped = inventory
            .filter(Boolean)
            .map(id => itemById[id]);

        const total = field =>
            equipped.reduce(
                (sum, item) => sum + (item[field] || 0),
                0
            );

        const spent = total("cost");
        const attackDamage = total("attackDamage");
        const abilityPower = total("abilityPower");

        const defense = defenseById[enemyEquipment];

        const originalResistance = attackType === "physical"
            ? enemy.armor
            : enemy.magicResist;

        const originalDamage = Math.round(
            BASE_DAMAGE * 100 / (100 + originalResistance)
        );

        const startingHealth = Math.ceil(
            originalDamage * TARGET_HEALTH_MULTIPLIER
        );

        const health =
            startingHealth + (defense?.health || 0);

        const maxHealth =
            enemy.health + (defense?.health || 0);

        const armor =
            enemy.armor + (defense?.armor || 0);

        const magicResist =
            enemy.magicResist + (defense?.magicResist || 0);

        const resistance = attackType === "physical"
            ? armor
            : magicResist;

        const relevantStat = attackType === "physical"
            ? "attackDamage"
            : "abilityPower";

        const bonusRaw = attackType === "physical"
            ? attackDamage * AD_SCALING
            : abilityPower * AP_SCALING;

        const rawDamage = BASE_DAMAGE + bonusRaw;

        const baselineDamage = Math.round(
            BASE_DAMAGE * 100 / (100 + resistance)
        );

        const damage = Math.round(
            rawDamage * 100 / (100 + resistance)
        );

        const damageWithoutEnemyEquipment = Math.round(
            rawDamage * 100 / (100 + originalResistance)
        );

        const additionalDamage = damage - baselineDamage;

        const increasePercent = baselineDamage > 0
            ? Math.round(
                additionalDamage / baselineDamage * 100
            )
            : 0;

        const remaining = Math.max(0, health - damage);

        const baselineRemaining = Math.max(
            0,
            health - baselineDamage
        );

        const enemyDamagePrevented =
            damageWithoutEnemyEquipment - damage;

        const eliminated = remaining === 0;

        return {
            enemy,
            attackType,
            equipped,
            spent,
            gold: START_GOLD - spent,
            attackDamage,
            abilityPower,
            defense,
            startingHealth,
            health,
            maxHealth,
            armor,
            magicResist,
            resistance,
            relevantStat,
            rawDamage,
            baselineDamage,
            baselineRemaining,
            damage,
            additionalDamage,
            increasePercent,
            remaining,
            enemyDamagePrevented,
            damageWithoutEnemyEquipment,
            eliminated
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
        if (
            !Object.hasOwn(itemById, id) ||
            slot < 0 ||
            slot >= inventory.length
        ) {
            return;
        }

        const next = [...inventory];
        const oldSlot = next.indexOf(id);

        if (oldSlot !== -1) {
            next[oldSlot] = null;
        }

        next[slot] = id;

        const cost = next.reduce((sum, itemId) => {
            return sum + (
                itemId ? itemById[itemId].cost : 0
            );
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

    function startingHealthRow(health) {
        const row = el("div", "damage-row");
        const heading = el("div", "damage-row-heading");

        heading.append(
            el("span", "", "Starting enemy health"),
            el("strong", "", `${health} / ${health} HP`)
        );

        const track = el(
            "div",
            "offensive-health-track"
        );

        track.setAttribute("role", "img");

        track.setAttribute(
            "aria-label",
            `Enemy has ${health} HP before the practice attack.`
        );

        row.append(heading, track);

        return row;
    }

    function damageRow(label, damage, health, remaining) {
        const row = el("div", "damage-row");
        const heading = el("div", "damage-row-heading");

        heading.append(
            el("span", "", label),
            el("strong", "", `${damage} damage`)
        );

        const track = el(
            "div",
            "offensive-health-track"
        );

        const damageOverlay = el(
            "div",
            "offensive-damage-overlay"
        );

        const damagePercent = Math.min(
            100,
            damage / Math.max(1, health) * 100
        );

        damageOverlay.style.width =
            `${damagePercent}%`;

        track.setAttribute("role", "img");

        track.setAttribute(
            "aria-label",
            `${label}: ${damage} damage dealt. ` +
            `Enemy starts with ${health} HP and has ` +
            `${remaining} HP remaining. ` +
            (remaining === 0
                ? "Enemy eliminated."
                : "Enemy survives.")
        );

        track.append(damageOverlay);

        const result = el(
            "small",
            remaining === 0
                ? "outcome-safe offensive-result"
                : "muted offensive-result",
            remaining === 0
                ? `0 / ${health} HP remaining — Eliminated`
                : `${remaining} / ${health} HP remaining`
        );

        row.append(
            heading,
            track,
            result
        );

        return row;
    }

    function healthLegend() {
        const legend = el(
            "div",
            "offensive-health-legend"
        );

        const remaining = el(
            "span",
            "offensive-legend-item"
        );

        remaining.append(
            el(
                "span",
                "offensive-legend-color remaining-color"
            ),
            el("span", "", "Remaining health")
        );

        const lost = el(
            "span",
            "offensive-legend-item"
        );

        lost.append(
            el(
                "span",
                "offensive-legend-color damage-color"
            ),
            el("span", "", "Damage taken")
        );

        legend.append(remaining, lost);

        return legend;
    }

    function render() {
        if (!currentChampion) {
            root.textContent = "Choose a champion to begin.";
            return;
        }

        const r = calculate();
        const playerName = currentChampion.name;

        const title = document.getElementById(
            "offensive-intro-title"
        );

        const description = document.getElementById(
            "offensive-intro-desc"
        );

        if (title) {
            title.textContent =
                `Practice Scenario: ${playerName} vs ${r.enemy.name}`;
        }

        if (description) {
            description.textContent =
                `Playing as ${playerName}. Your opponent is already ` +
                `weakened. Equip offensive items to increase your ` +
                `${r.attackType} damage and try to eliminate them.`;
        }

        const activeElement = document.activeElement;

        const focusKey = root.contains(activeElement)
            ? activeElement.dataset.focusKey
            : null;

        const detailsWereOpen =
            root.querySelector(".calculation-details")?.open ||
            false;

        const tooltipWasOpen =
            root.querySelector("#offensive-damage-tooltip")
                ?.hidden === false;

        root.replaceChildren();

        const bar = el("div", "sandbox-topbar");
        const badge = el("div", "sandbox-player-badge");

        const playerImage = el(
            "img",
            "sandbox-player-img"
        );

        playerImage.src =
            `assets/images/${currentChampion.id}.jpg`;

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
            enemyEquipment = "";
            pendingItem = null;
            notice = "Scenario reset.";
            render();
        });

        bar.append(badge, reset);
        root.append(bar);

        const threat = section("Outgoing Damage");
        const enemyHeader = el("div", "enemy-header");

        const portrait = el("img", "enemy-portrait");

        portrait.src =
            `assets/images/${r.enemy.id}.jpg`;

        portrait.alt = `${r.enemy.name} portrait`;

        const enemyText = el("div", "enemy-labels");

        enemyText.append(
            el(
                "h4",
                "",
                `${r.enemy.name} — ${r.enemy.role}`
            )
        );

        const term = el(
            "button",
            "jargon-term",
            `${r.attackType} practice attack`
        );

        term.type = "button";
        term.dataset.focusKey = "damage-term";

        term.setAttribute(
            "aria-expanded",
            String(tooltipWasOpen)
        );

        const tooltip = el(
            "span",
            "inline-tooltip",
            r.attackType === "physical"
                ? "This practice attack scales with Attack Damage and is reduced by Armor."
                : "This practice ability scales with Ability Power and is reduced by Magic Resist."
        );

        tooltip.hidden = !tooltipWasOpen;
        tooltip.id = "offensive-damage-tooltip";

        term.setAttribute("aria-controls", tooltip.id);

        term.addEventListener("click", () => {
            tooltip.hidden = !tooltip.hidden;

            term.setAttribute(
                "aria-expanded",
                String(!tooltip.hidden)
            );
        });

        enemyText.append(term, tooltip);

        enemyText.append(
            el(
                "p",
                "outcome-health",
                `Weakened target: ${r.health} / ${r.maxHealth} HP`
            ),
            el(
                "p",
                "muted",
                `Armor: ${r.armor} · Magic Resist: ${r.magicResist}`
            )
        );

        const controls = el("div", "enemy-controls");

        const label = el(
            "label",
            "enemy-select-label",
            "Choose opponent"
        );

        label.htmlFor = "offensive-enemy-picker";

        const picker = el("select", "enemy-select");

        picker.id = "offensive-enemy-picker";
        picker.dataset.focusKey = "enemy-picker";

        for (const scenario of scenarios) {
            const option = el(
                "option",
                "",
                scenario.name
            );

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

        const switchButton = el(
            "button",
            "",
            "Switch Enemy"
        );

        switchButton.type = "button";
        switchButton.dataset.focusKey = "switch-enemy";

        switchButton.addEventListener("click", () => {
            selectEnemy(
                (enemyIndex + 1) % scenarios.length
            );
        });

        const defenseLabel = el(
            "label",
            "enemy-select-label",
            "Enemy equipment"
        );

        defenseLabel.htmlFor = "enemy-equipment-picker";

        const defensePicker = el(
            "select",
            "enemy-select"
        );

        defensePicker.id = "enemy-equipment-picker";
        defensePicker.dataset.focusKey = "enemy-equipment";

        const noEquipment = el(
            "option",
            "",
            "No equipment"
        );

        noEquipment.value = "";

        defensePicker.append(noEquipment);

        for (const item of defensiveItems) {
            const option = el(
                "option",
                "",
                item.name
            );

            option.value = item.id;
            defensePicker.append(option);
        }

        defensePicker.value = enemyEquipment;

        defensePicker.addEventListener("change", () => {
            enemyEquipment = defensePicker.value;
            pendingItem = null;
            notice = "";
            render();
        });

        controls.append(
            label,
            picker,
            switchButton,
            defenseLabel,
            defensePicker
        );

        enemyHeader.append(
            portrait,
            enemyText,
            controls
        );

        threat.append(enemyHeader);

        if (r.defense) {
            const enemyItem = el(
                "div",
                "enemy-equipped-item"
            );

            const itemText = el("div");

            itemText.append(
                el(
                    "strong",
                    "",
                    `${r.enemy.name} equipped ${r.defense.name}`
                ),
                el(
                    "small",
                    "muted",
                    r.defense.description
                )
            );

            enemyItem.append(
                itemImage(r.defense),
                itemText
            );

            threat.append(enemyItem);
        }

        threat.append(
            el(
                "p",
                "",
                `${playerName} deals ${r.damage} ${r.attackType} ` +
                `damage · ${r.enemy.name} starts with ${r.health} HP`
            )
        );

        const comparison = el(
            "div",
            "damage-comparison offensive-comparison"
        );

        comparison.append(
            startingHealthRow(r.health),
            damageRow(
                "Without offensive equipment",
                r.baselineDamage,
                r.health,
                r.baselineRemaining
            ),
            damageRow(
                "With current equipment",
                r.damage,
                r.health,
                r.remaining
            ),
            healthLegend()
        );

        const comparisonSummary = el(
            "div",
            "comparison-summary"
        );

        comparisonSummary.append(
            el(
                "strong",
                r.additionalDamage > 0
                    ? "outcome-safe"
                    : "muted",
                `+${r.additionalDamage} additional damage ` +
                `(${r.increasePercent}%)`
            )
        );

        if (r.enemyDamagePrevented > 0) {
            comparisonSummary.append(
                el(
                    "span",
                    "outcome-health",
                    `Enemy equipment blocks ` +
                    `${r.enemyDamagePrevented} damage`
                )
            );
        }

        if (r.defense?.health > 0) {
            comparisonSummary.append(
                el(
                    "span",
                    "outcome-health",
                    `Enemy gains +${r.defense.health} HP`
                )
            );
        }

        comparison.append(comparisonSummary);

        threat.append(
            comparison,
            el(
                "strong",
                r.eliminated
                    ? "threat-status outcome-safe"
                    : "threat-status",
                r.eliminated
                    ? `${r.enemy.name} would be eliminated! (0 HP)`
                    : `${r.enemy.name} survives with ${r.remaining} HP`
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
                const effective =
                    item[r.relevantStat] > 0;

                const effectiveness = effective
                    ? "Increases damage"
                    : "Does not boost this attack";

                slot.replaceChildren(
                    itemImage(item),
                    el("strong", "", item.name),
                    el("span", "", item.description),
                    el(
                        "small",
                        "effectiveness-label",
                        effectiveness
                    ),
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

                slot.classList.add(
                    "filled",
                    effective ? "counter" : "ineffective"
                );

                slot.addEventListener("dragstart", event => {
                    event.dataTransfer.setData(
                        "text/plain",
                        id
                    );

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
                "Item border guide: Green = increases practice damage. " +
                "Red = does not increase the damage of this practice attack."
            )
        );

        slots.append(
            el(
                "p",
                "muted",
                `Bonus Attack Damage: ${r.attackDamage} · ` +
                `Bonus Ability Power: ${r.abilityPower} · ` +
                `Damage dealt: ${r.damage}`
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
                el(
                    "span",
                    "",
                    `${item.description} · ${item.cost} Gold`
                ),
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
                        pendingItem === item.id
                            ? null
                            : item.id;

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

        const phrases = [];

        if (r.equipped.length === 0) {
            phrases.push(
                `Your current attack is not strong enough to eliminate ` +
                `${r.enemy.name}. Equip offensive items to increase ` +
                `your ${r.attackType} practice damage.`
            );
        }

        if (r.additionalDamage > 0) {
            phrases.push(
                r.attackType === "physical"
                    ? `Attack Damage increases this practice attack by ${r.additionalDamage} damage after Armor.`
                    : `Ability Power increases this practice ability by ${r.additionalDamage} damage after Magic Resist.`
            );
        }

        const ineffective = r.equipped.some(
            item => item[r.relevantStat] <= 0
        );

        if (ineffective) {
            phrases.push(
                r.attackType === "physical"
                    ? "Ability Power does not increase this particular practice attack."
                    : "Attack Damage does not increase this particular practice ability."
            );
        }

        if (r.defense) {
            if (r.defense.health > 0) {
                phrases.push(
                    "Ruby Crystal increases the enemy's health " +
                    "without reducing the damage you deal."
                );
            } else if (r.enemyDamagePrevented > 0) {
                phrases.push(
                    `${r.defense.name} reduces your damage by ` +
                    `${r.enemyDamagePrevented} compared with ` +
                    "the enemy having no equipment."
                );
            } else {
                phrases.push(
                    `${r.defense.name} does not reduce this ` +
                    `${r.attackType} practice damage.`
                );
            }
        }

        if (r.eliminated) {
            phrases.push(
                `Your equipment provides enough damage to eliminate ` +
                `${r.enemy.name}.`
            );

            if (!r.defense) {
                phrases.push(
                    "Try giving the enemy defensive equipment " +
                    "to see how the outcome changes."
                );
            }

            message.classList.add("success");
        } else {
            phrases.push(
                `${r.enemy.name} survives with ${r.remaining} HP. ` +
                `You need ${r.remaining} more damage to eliminate them.`
            );

            if (r.equipped.length > 0 || r.defense) {
                message.classList.add("caution");
            }
        }

        message.textContent = phrases.join(" ");

        feedback.append(message);
        root.append(feedback);

        const details = el(
            "details",
            "calculation-details"
        );

        details.open = detailsWereOpen;

        const summary = el(
            "summary",
            "",
            "How is damage calculated?"
        );

        summary.dataset.focusKey = "calculation-details";

        details.append(summary);

        const scaling = r.attackType === "physical"
            ? `${BASE_DAMAGE} + (${AD_SCALING} × ${r.attackDamage})`
            : `${BASE_DAMAGE} + (${AP_SCALING} × ${r.abilityPower})`;

        details.append(
            el(
                "p",
                "",
                `Raw practice damage = ${scaling} = ${r.rawDamage}.`
            ),
            el(
                "p",
                "",
                `Damage after resistance = ${r.rawDamage} × ` +
                `100 / (100 + ${r.resistance}) ≈ ${r.damage} damage.`
            ),
            el(
                "p",
                "",
                `Enemy remaining health = max(0, ` +
                `${r.health} − ${r.damage}) = ${r.remaining} HP.`
            )
        );

        root.append(details);

        root.append(
            el(
                "p",
                "muted study-note",
                "Enemies begin at reduced health for this practice scenario. " +
                "Each health bar represents the health available before " +
                "a hypothetical attack. Damage values and scaling are " +
                "simplified for learning purposes. Actual abilities may " +
                "scale with different stats regardless of their damage type."
            )
        );

        if (focusKey) {
            const nextFocus = Array.from(
                root.querySelectorAll("[data-focus-key]")
            ).find(
                node => node.dataset.focusKey === focusKey
            );

            nextFocus?.focus({ preventScroll: true });
        }

        announcement.textContent =
            `${notice ? notice + " " : ""}` +
            `${r.gold} gold remaining. ` +
            `${r.additionalDamage} additional damage. ` +
            (r.eliminated
                ? `${r.enemy.name} would be eliminated.`
                : `${r.enemy.name} survives with ${r.remaining} HP.`);
    }

    render();
    return setChampion;
}