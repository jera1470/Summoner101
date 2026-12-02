export function initProgression(root, recipes) {
    let recipe = recipes[0];
    let inventory = [null, null, null];
    let visit = 0;
    let gold = recipe.shopVisits[0];
    let pendingItem = null;
    let completed = false;
    let notice = "";
    let noticeType = "";
    let purchaseId = 0;

    const announcement = document.createElement("div");
    announcement.className = "sr-only";
    announcement.setAttribute("role", "status");
    announcement.setAttribute("aria-live", "polite");
    announcement.setAttribute("aria-atomic", "true");

    root.after(announcement);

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

    function button(label, action, className = "", key = "") {
        const node = el("button", className, label);
        node.type = "button";

        if (key) {
            node.dataset.focusKey = key;
        }

        node.addEventListener("click", action);

        return node;
    }

    function section(name) {
        const panel = el("section", "sandbox-panel");
        panel.append(el("h3", "", name));
        return panel;
    }

    function image(item, className = "item-icon") {
        const node = el("img", className);
        node.src = `assets/items/${item.id}.png`;
        node.alt = "";
        node.draggable = false;
        return node;
    }

    function format(value) {
        return value.toLocaleString("en-US");
    }

    function getItem(id) {
        return recipe.shopItems.find(item => item.id === id);
    }

    function setNotice(text, type = "") {
        notice = text;
        noticeType = type;
    }

    function requiredCounts() {
        const counts = {};

        for (const id of recipe.components) {
            counts[id] = (counts[id] || 0) + 1;
        }

        return counts;
    }

    function calculate() {
        const required = requiredCounts();
        const owned = {};

        const stats = {
            attackDamage: 0,
            abilityPower: 0,
            armor: 0,
            magicResist: 0,
            health: 0,
            criticalChance: 0,
            criticalDamage: 0
        };

        let invested = 0;
        let matchedComponents = 0;

        for (const entry of inventory.filter(Boolean)) {
            const item = entry.completed
                ? recipe.completedItem
                : getItem(entry.id);

            for (const key of Object.keys(stats)) {
                stats[key] += item[key] || 0;
            }

            if (!entry.completed) {
                owned[entry.id] =
                    (owned[entry.id] || 0) + 1;
            }
        }

        for (const [id, count] of Object.entries(required)) {
            const matched = Math.min(
                count,
                owned[id] || 0
            );

            matchedComponents += matched;
            invested += matched * getItem(id).cost;
        }

        if (completed) {
            invested = recipe.cost;
            matchedComponents = recipe.components.length;
        }

        const remainingCost = completed
            ? 0
            : recipe.cost - invested;

        const allComponents =
            matchedComponents === recipe.components.length;

        const totalEarned = recipe.shopVisits
            .slice(0, visit + 1)
            .reduce((sum, amount) => sum + amount, 0);

        return {
            required,
            owned,
            invested,
            remainingCost,
            matchedComponents,
            allComponents,
            totalEarned,
            ...stats
        };
    }

    function formatStats(r) {
        const labels = [
            ["attackDamage", "Attack Damage", ""],
            ["abilityPower", "Ability Power", ""],
            ["armor", "Armor", ""],
            ["magicResist", "Magic Resist", ""],
            ["health", "Health", ""],
            ["criticalChance", "Critical Strike Chance", "%"],
            ["criticalDamage", "Critical Strike Damage", "%"]
        ];

        const activeStats = labels
            .filter(([key]) => r[key] > 0)
            .map(([key, label, suffix]) => {
                return `+${r[key]}${suffix} ${label}`;
            });

        return activeStats.length > 0
            ? activeStats.join(" · ")
            : "No bonus stats yet";
    }

    function isSubcomponent(id) {
        return recipe.id === "thornmail" && id === "cloth";
    }

    function reset() {
        inventory = [null, null, null];
        visit = 0;
        gold = recipe.shopVisits[0];
        pendingItem = null;
        completed = false;
        purchaseId = 0;

        setNotice(
            "Purchase useful components before returning to base."
        );

        render();
    }

    function selectRecipe(id) {
        const next = recipes.find(item => item.id === id);

        if (!next) {
            return;
        }

        recipe = next;
        reset();
    }

    function buy(id, slot) {
        if (completed) {
            return;
        }

        const item = getItem(id);

        if (!item) {
            return;
        }

        if (
            !Number.isInteger(slot) ||
            slot < 0 ||
            slot >= inventory.length
        ) {
            return;
        }

        if (inventory[slot]) {
            setNotice(
                "Choose an empty inventory slot before purchasing.",
                "caution"
            );

            render();
            return;
        }

        if (gold < item.cost) {
            setNotice(
                `Not enough gold. ${item.name} costs ` +
                `${format(item.cost)} gold. You have ` +
                `${format(gold)} gold available.`,
                "caution"
            );

            render();
            return;
        }

        const before = calculate();

        gold -= item.cost;

        inventory[slot] = {
            id: item.id,
            purchaseId: ++purchaseId,
            purchasedVisit: visit,
            completed: false
        };

        pendingItem = null;

        const after = calculate();

        if (after.invested > before.invested) {
            setNotice(
                `Correct component purchased! You gained ` +
                `${item.description.replace(/^\+/, "")} ` +
                `and reduced the remaining item cost by ` +
                `${format(item.cost)} gold.`,
                "success"
            );
        } else if (isSubcomponent(item.id)) {
            setNotice(
                "Cloth Armor builds into Bramble Vest and Chain Vest " +
                "in the actual game. This simplified exercise uses " +
                "those intermediate items directly. Consider undoing " +
                "this purchase.",
                "caution"
            );
        } else {
            setNotice(
                `${item.name} provides stats but does not ` +
                "advance this recipe. Consider undoing the purchase.",
                "caution"
            );
        }

        render();
    }

    function undo(slot) {
        const entry = inventory[slot];

        if (!entry || completed) {
            return;
        }

        if (entry.purchasedVisit !== visit) {
            setNotice(
                "This item was purchased during an earlier shop visit. " +
                "Only purchases from the current visit can be undone.",
                "caution"
            );

            render();
            return;
        }

        const item = getItem(entry.id);

        gold += item.cost;
        inventory[slot] = null;
        pendingItem = null;

        setNotice(
            `${item.name} purchase undone. ` +
            `${format(item.cost)} gold refunded.`
        );

        render();
    }

    function move(from, to) {
        if (
            completed ||
            !Number.isInteger(from) ||
            !Number.isInteger(to) ||
            from < 0 ||
            to < 0 ||
            from >= inventory.length ||
            to >= inventory.length ||
            !inventory[from]
        ) {
            return;
        }

        [inventory[from], inventory[to]] =
            [inventory[to], inventory[from]];

        pendingItem = null;
        render();
    }

    function nextVisit() {
        if (
            completed ||
            visit >= recipe.shopVisits.length - 1
        ) {
            return;
        }

        const before = calculate();
        const savedGold = gold;

        visit += 1;
        gold += recipe.shopVisits[visit];
        pendingItem = null;

        let message =
            `You earned ${format(recipe.shopVisits[visit])} ` +
            `gold and returned to base. Your previous ` +
            `${format(savedGold)} gold and purchased ` +
            "items carried over.";

        if (before.invested === 0) {
            message +=
                " Purchasing useful components earlier can " +
                "provide immediate stat benefits while you save.";
        }

        setNotice(message);
        render();
    }

    function completeItem() {
        if (completed) {
            return;
        }

        const r = calculate();

        if (gold < r.remainingCost) {
            setNotice(
                `You need ${format(r.remainingCost - gold)} ` +
                "more gold to complete this item.",
                "caution"
            );

            render();
            return;
        }

        const required = { ...r.required };
        const next = [...inventory];

        let consumed = 0;

        for (let i = 0; i < next.length; i++) {
            const entry = next[i];

            if (entry && required[entry.id] > 0) {
                required[entry.id] -= 1;
                next[i] = null;
                consumed += 1;
            }
        }

        const destination = next.indexOf(null);

        if (destination === -1) {
            setNotice(
                "Make room in your inventory before completing the item.",
                "caution"
            );

            render();
            return;
        }

        gold -= r.remainingCost;

        next[destination] = {
            id: recipe.id,
            completed: true,
            purchaseId: ++purchaseId,
            purchasedVisit: visit
        };

        inventory = next;
        completed = true;
        pendingItem = null;

        if (r.allComponents) {
            const freed = Math.max(0, consumed - 1);

            setNotice(
                `Build completed! Your required components ` +
                `combined into ${recipe.name}. ` +
                `${freed} inventory ${freed === 1 ? "slot" : "slots"} freed.`,
                "success"
            );
        } else if (consumed > 0) {
            setNotice(
                `You completed ${recipe.name} using your owned ` +
                "components and paying the remaining purchase price.",
                "success"
            );
        } else {
            setNotice(
                `You purchased ${recipe.name} directly. ` +
                "Completed items can also be bought when you have " +
                "enough gold, but purchasing components earlier " +
                "provides useful stats while you save.",
                "success"
            );
        }

        render();
    }

    function progressBar(value, maximum) {
        const track = el("div", "progression-track");
        const fill = el("div", "progression-fill");

        fill.style.width =
            `${Math.min(100, value / maximum * 100)}%`;

        track.setAttribute("role", "progressbar");
        track.setAttribute("aria-label", "Gold invested in target item");
        track.setAttribute("aria-valuemin", "0");
        track.setAttribute("aria-valuemax", String(maximum));
        track.setAttribute("aria-valuenow", String(value));

        track.append(fill);

        return track;
    }

    function buildTree(r) {
        const tree = el("div", "build-tree");

        const target = el(
            "div",
            "build-node target-node" +
            (completed ? " owned" : "")
        );

        target.append(
            image(recipe, "build-icon"),
            el("strong", "", recipe.name),
            el(
                "span",
                completed ? "outcome-safe" : "build-price",
                completed
                    ? "Completed"
                    : `${format(r.remainingCost)} Gold remaining`
            )
        );

        tree.append(target);

        const connector = el("div", "build-tree-connector");
        connector.setAttribute("aria-hidden", "true");

        const children = el("div", "build-children");
        const seen = {};

        children.style.setProperty(
            "--component-count",
            recipe.components.length
        );

        for (const id of recipe.components) {
            const item = getItem(id);

            seen[id] = (seen[id] || 0) + 1;

            const owned =
                completed ||
                (r.owned[id] || 0) >= seen[id];

            const child = el(
                "div",
                "build-child" +
                (owned ? " owned" : "")
            );

            const line = el("div", "build-child-line");
            line.setAttribute("aria-hidden", "true");

            const node = el(
                "div",
                "build-node" +
                (owned ? " owned" : "")
            );

            node.append(
                image(item, "build-icon"),
                el("strong", "", item.name),
                el(
                    "span",
                    owned ? "outcome-safe" : "build-price",
                    owned
                        ? completed
                            ? "Recipe fulfilled"
                            : "Purchased"
                        : `${format(item.cost)} Gold`
                )
            );

            child.append(line, node);
            children.append(child);
        }

        tree.append(connector, children);

        return tree;
    }

    function render() {
        const r = calculate();

        const activeElement = document.activeElement;

        const focusKey = root.contains(activeElement)
            ? activeElement.dataset.focusKey
            : null;

        const detailsWereOpen =
            root.querySelector(".calculation-details")?.open ||
            false;

        root.replaceChildren();

        const title = document.getElementById(
            "progression-intro-title"
        );

        if (title) {
            title.textContent =
                `Practice Scenario: Build ${recipe.name}`;
        }

        const topbar = el("div", "sandbox-topbar");

        topbar.append(
            el(
                "span",
                "",
                `ITEM BUILDING PRACTICE · SHOP VISIT ` +
                `${visit + 1} OF ${recipe.shopVisits.length}`
            ),
            button(
                "Reset Scenario",
                reset,
                "",
                "reset"
            )
        );

        root.append(topbar);

        const visits = section("Shop Progression");
        const visitGrid = el("div", "shop-visit-grid");

        recipe.shopVisits.forEach((amount, index) => {
            const state = index === visit
                ? " current"
                : index < visit
                    ? " visited"
                    : "";

            const card = el(
                "div",
                "shop-visit-card" + state
            );

            card.append(
                el("strong", "", `Visit ${index + 1}`),
                el(
                    "span",
                    "build-price",
                    `+${format(amount)} Gold`
                ),
                el(
                    "small",
                    "muted",
                    index === visit
                        ? completed
                            ? "Build completed"
                            : "Current visit"
                        : index < visit
                            ? "Completed"
                            : "Upcoming"
                )
            );

            visitGrid.append(card);
        });

        visits.append(visitGrid);

        const visitSummary = el(
            "div",
            "progression-summary"
        );

        visitSummary.append(
            el(
                "strong",
                "build-price",
                `${format(gold)} Gold available`
            ),
            el(
                "span",
                "muted",
                `${format(r.totalEarned)} total gold earned`
            )
        );

        visits.append(visitSummary);

        root.append(visits);

        const target = section("Target Item");

        const targetControls = el(
            "div",
            "progression-target-controls"
        );

        const label = el(
            "label",
            "enemy-select-label",
            "Choose target item"
        );

        label.htmlFor = "recipe-picker";

        const picker = el("select", "enemy-select");
        picker.id = "recipe-picker";
        picker.dataset.focusKey = "recipe-picker";

        for (const optionRecipe of recipes) {
            const option = el(
                "option",
                "",
                optionRecipe.name
            );

            option.value = optionRecipe.id;
            picker.append(option);
        }

        picker.value = recipe.id;

        picker.addEventListener("change", () => {
            selectRecipe(picker.value);
        });

        targetControls.append(label, picker);
        target.append(targetControls);

        target.append(
            el(
                "p",
                "muted",
                `${recipe.description} Total cost: ` +
                `${format(recipe.cost)} Gold.`
            ),
            buildTree(r)
        );

        const buildSummary = el(
            "div",
            "progression-summary"
        );

        buildSummary.append(
            el(
                "span",
                "",
                `Required components: ${r.matchedComponents} / ` +
                `${recipe.components.length}`
            ),
            el(
                "span",
                "build-price",
                `Combination cost: ${format(recipe.combineCost)} Gold`
            )
        );

        target.append(buildSummary);

        target.append(
            progressBar(r.invested, recipe.cost),
            el(
                "p",
                "muted",
                `${format(r.invested)} / ` +
                `${format(recipe.cost)} Gold invested ` +
                `(${Math.round(r.invested / recipe.cost * 100)}%)`
            )
        );

        const finish = button(
            completed
                ? "Item Completed"
                : r.allComponents
                    ? `Combine Item — ${format(r.remainingCost)} Gold`
                    : `Purchase Target Item — ${format(r.remainingCost)} Gold`,
            completeItem,
            "complete-item-button",
            "complete-item"
        );

        finish.disabled =
            completed || gold < r.remainingCost;

        target.append(finish);

        if (!completed && gold < r.remainingCost) {
            target.append(
                el(
                    "p",
                    "muted study-note",
                    "Purchase affordable components now or " +
                    "save your gold for a later shop visit."
                )
            );
        }

        if (recipe.id === "thornmail") {
            target.append(
                el(
                    "p",
                    "muted study-note",
                    "This exercise uses the immediate components of " +
                    "Thornmail. Bramble Vest and Chain Vest can also " +
                    "be built from smaller components in the actual game."
                )
            );
        }

        root.append(target);

        const slots = section("Active Inventory");

        slots.append(
            el(
                "p",
                "muted",
                `Gold remaining: ${format(gold)} / ` +
                `${format(r.totalEarned)}. ` +
                "Click an item, then an empty slot, " +
                "or drag an item into an empty slot to purchase."
            )
        );

        const inventoryGrid = el("div", "inventory-grid");
        const used = {};

        inventory.forEach((entry, index) => {
            const slot = button(
                "",
                () => {
                    if (pendingItem) {
                        buy(pendingItem, index);
                    } else if (entry) {
                        undo(index);
                    }
                },
                "inventory-slot",
                `slot-${index}`
            );

            if (entry) {
                const item = entry.completed
                    ? {
                        id: recipe.id,
                        name: recipe.name,
                        ...recipe.completedItem
                    }
                    : getItem(entry.id);

                used[entry.id] =
                    (used[entry.id] || 0) + 1;

                const relevant =
                    entry.completed ||
                    used[entry.id] <=
                        (r.required[entry.id] || 0);

                const subcomponent =
                    !relevant && isSubcomponent(entry.id);

                slot.classList.add(
                    "filled",
                    relevant
                        ? "counter"
                        : subcomponent
                            ? "health-item"
                            : "ineffective"
                );

                const status = entry.completed
                    ? "Completed item"
                    : relevant
                        ? "Required component"
                        : subcomponent
                            ? "Subcomponent — not used in this exercise"
                            : "Not needed for this recipe";

                const undoable =
                    !completed &&
                    entry.purchasedVisit === visit;

                slot.append(
                    image(item),
                    el("strong", "", item.name),
                    el("span", "", item.description),
                    el(
                        "small",
                        "effectiveness-label",
                        status
                    ),
                    el(
                        "small",
                        "",
                        entry.completed
                            ? "Build complete"
                            : undoable
                                ? "Click to undo purchase"
                                : "Purchased in an earlier visit"
                    )
                );

                slot.setAttribute(
                    "aria-label",
                    `Slot ${index + 1}: ${item.name}. ` +
                    `${status}. ` +
                    (undoable
                        ? "Activate to undo purchase."
                        : "Purchase cannot be undone.")
                );

                slot.draggable = !completed;

                slot.addEventListener("dragstart", event => {
                    event.dataTransfer.setData(
                        "text/plain",
                        `slot:${index}`
                    );

                    event.dataTransfer.effectAllowed = "move";
                });
            } else {
                slot.textContent =
                    `Slot ${index + 1}\nDrop item here`;

                slot.setAttribute(
                    "aria-label",
                    `Slot ${index + 1}: Empty. ` +
                    "Select a component to purchase."
                );
            }

            slot.addEventListener("dragover", event => {
                event.preventDefault();
            });

            slot.addEventListener("drop", event => {
                event.preventDefault();

                const value =
                    event.dataTransfer.getData("text/plain");

                if (value.startsWith("slot:")) {
                    move(Number(value.slice(5)), index);
                } else if (value.startsWith("shop:")) {
                    buy(value.slice(5), index);
                }
            });

            inventoryGrid.append(slot);
        });

        slots.append(inventoryGrid);

        const inventoryFeedback = el(
            "p",
            "inventory-feedback" +
            (noticeType === "caution" ? " caution" : ""),
            notice || "Select or drag a component to purchase it."
        );

        slots.append(inventoryFeedback);

        const borderGuide = recipe.id === "thornmail"
            ? "Item border guide: Green = required component. " +
              "Yellow = subcomponent not used in this exercise. " +
              "Red = does not contribute to the target recipe."
            : "Item border guide: Green = contributes to your " +
              "target item. Red = does not contribute to this recipe.";

        slots.append(
            el(
                "p",
                "muted",
                borderGuide
            ),
            el(
                "p",
                "muted",
                `Current build stats: ${formatStats(r)}`
            )
        );

        root.append(slots);

        const shop = section("Choose an Item");
        const shopGrid = el("div", "item-grid");

        for (const item of recipe.shopItems) {
            const count = r.owned[item.id] || 0;

            const card = button(
                "",
                () => {
                    pendingItem =
                        pendingItem === item.id
                            ? null
                            : item.id;

                    setNotice(
                        pendingItem
                            ? `Choose an empty slot to purchase ${item.name}.`
                            : ""
                    );

                    render();
                },
                "item-card" +
                (pendingItem === item.id ? " selected" : ""),
                `item-${item.id}`
            );

            card.draggable = !completed;
            card.disabled = completed;

            card.setAttribute(
                "aria-pressed",
                String(pendingItem === item.id)
            );

            card.append(
                image(item),
                el("strong", "", item.name),
                el(
                    "span",
                    "",
                    `${item.description} · ${format(item.cost)} Gold`
                ),
                el(
                    "small",
                    "",
                    count > 0
                        ? `${count} owned — click or drag to buy another`
                        : "Click or drag to purchase"
                )
            );

            card.addEventListener("dragstart", event => {
                if (completed) {
                    event.preventDefault();
                    return;
                }

                event.dataTransfer.setData(
                    "text/plain",
                    `shop:${item.id}`
                );

                event.dataTransfer.effectAllowed = "copy";
            });

            shopGrid.append(card);
        }

        shop.append(shopGrid);

        shop.addEventListener("dragover", event => {
            event.preventDefault();
        });

        shop.addEventListener("drop", event => {
            event.preventDefault();

            const value =
                event.dataTransfer.getData("text/plain");

            if (value.startsWith("slot:")) {
                undo(Number(value.slice(5)));
            }
        });

        const visitButton = button(
            completed
                ? "Build Completed"
                : visit >= recipe.shopVisits.length - 1
                    ? "All Shop Visits Completed"
                    : `Return to Base (+${format(recipe.shopVisits[visit + 1])} Gold)`,
            nextVisit,
            "return-base-button",
            "next-visit"
        );

        visitButton.disabled =
            completed ||
            visit >= recipe.shopVisits.length - 1;

        shop.append(visitButton);

        if (!completed) {
            shop.append(
                el(
                    "p",
                    "muted study-note",
                    "Returning to base simulates earning more gold " +
                    "through gameplay. Your inventory and unspent gold " +
                    "carry over, but earlier purchases can no longer be undone."
                )
            );
        }

        root.append(shop);

        const feedback = section("Build Feedback");
        const message = el("div", "combat-message");

        if (completed) {
            message.classList.add("success");

            message.textContent =
                `You completed ${recipe.name}! ` +
                `${notice} ` +
                `Your current build provides ${formatStats(r)}.`;
        } else if (r.allComponents) {
            if (gold >= r.remainingCost) {
                message.classList.add("success");

                message.textContent =
                    "All required components are purchased. " +
                    `You have enough gold to combine them into ${recipe.name}.`;
            } else {
                message.classList.add("caution");

                message.textContent =
                    "All required components are purchased. " +
                    `You need ${format(r.remainingCost - gold)} more gold ` +
                    "to pay the combination cost.";

                if (visit === recipe.shopVisits.length - 1) {
                    message.textContent +=
                        " Undo unnecessary purchases from this visit " +
                        "or reset the scenario if needed.";
                }
            }
        } else if (
            visit === recipe.shopVisits.length - 1 &&
            gold < r.remainingCost
        ) {
            message.classList.add("caution");

            message.textContent =
                "You have reached your final shop visit. " +
                "Review your purchases and undo any unnecessary " +
                "items from this visit. Reset the scenario if " +
                "earlier purchases prevent you from completing the build.";
        } else if (gold >= r.remainingCost) {
            message.classList.add("success");

            message.textContent =
                `You have enough gold to complete ${recipe.name}. ` +
                "Buying components earlier would have provided " +
                "useful stats while you saved.";
        } else {
            message.textContent =
                `You have purchased ${r.matchedComponents} of ` +
                `${recipe.components.length} required components. ` +
                "Use the build tree to plan your next purchase.";
        }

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
            "How does item pricing work?"
        );

        summary.dataset.focusKey = "calculation-details";

        details.append(
            summary,
            el(
                "p",
                "",
                "Completed item cost = required component costs " +
                "+ combination cost."
            ),
            el(
                "p",
                "",
                `Remaining cost = ${format(recipe.cost)} − ` +
                `${format(r.invested)} = ` +
                `${format(r.remainingCost)} Gold.`
            ),
            el(
                "p",
                "",
                "Owning a required component reduces the remaining " +
                "purchase price. Unrelated items still provide stats, " +
                "but do not reduce the target item's cost."
            )
        );

        root.append(details);

        root.append(
            el(
                "p",
                "muted study-note",
                "Shop visits, gold earnings, and item statistics " +
                "are simplified for this learning exercise. " +
                "Actual item recipes and prices may change with game patches. " +
                "Item passive effects are not simulated."
            )
        );

        if (focusKey) {
            const nextFocus = Array.from(
                root.querySelectorAll("[data-focus-key]")
            ).find(
                node => node.dataset.focusKey === focusKey
            );

            if (nextFocus && !nextFocus.disabled) {
                nextFocus.focus({ preventScroll: true });
            } else {
                root.querySelector(
                    '[data-focus-key="reset"]'
                )?.focus({ preventScroll: true });
            }
        }

        announcement.textContent =
            `${notice} ${format(gold)} gold available. ` +
            `${format(r.remainingCost)} gold remaining ` +
            `to complete ${recipe.name}.`;
    }

    reset();

    return reset;
}