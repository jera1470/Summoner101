const options = [
    {
        key: "range",
        title: "Attack Range",
        values: [
            "Close-Range (Melee)",
            "Long-Range (Ranged)"
        ]
    },
    {
        key: "damage",
        title: "Damage Type",
        values: [
            "Physical Attacker",
            "Magic Attacker"
        ]
    },
    {
        key: "lane",
        title: "Lane Role",
        values: [
            "Solo Top",
            "Jungle",
            "Mid Lane",
            "Bot Lane",
            "Support"
        ]
    }
];

export function initRoster(
    filterRoot,
    cardRoot,
    champions,
    selectChampion
) {
    const filters = {
        range: null,
        damage: null,
        lane: null
    };

    let chosenId = null;

    filterRoot.replaceChildren();

    const filterStatus = document.createElement("div");
    filterStatus.className = "filter-status";

    const matchCount = document.createElement("span");
    matchCount.className = "match-count";
    matchCount.setAttribute("role", "status");
    matchCount.setAttribute("aria-live", "polite");

    const clearButton = document.createElement("button");
    clearButton.type = "button";
    clearButton.className = "secondary-button clear-filters";
    clearButton.textContent = "Clear Filters";

    const emptyMessage = document.createElement("p");
    emptyMessage.className = "filter-empty-message";
    emptyMessage.textContent =
        "No champions match these filters. Try clearing a filter to see more options.";
    emptyMessage.hidden = true;

    filterStatus.append(matchCount, clearButton);

    filterRoot.after(filterStatus, emptyMessage);

    function matching(champion) {
        return Object.entries(filters).every(([field, selection]) => {
            return !selection || champion[field] === selection;
        });
    }

    function attribute(text, className = "") {
        const label = document.createElement("span");
        label.className = `champion-tag ${className}`.trim();
        label.textContent = text;
        return label;
    }

    function draw() {
        const filterButtons = filterRoot.querySelectorAll(
            "[data-filter]"
        );

        for (const button of filterButtons) {
            const active =
                filters[button.dataset.filter] === button.dataset.value;

            button.classList.toggle("selected", active);
            button.setAttribute("aria-pressed", String(active));
        }

        const matchTotal = champions.filter(matching).length;
        const hasFilters = Object.values(filters).some(Boolean);

        matchCount.textContent =
            `${matchTotal} of ${champions.length} champions match`;

        clearButton.disabled = !hasFilters;
        emptyMessage.hidden = matchTotal !== 0;

        cardRoot.replaceChildren();

        for (const champion of champions) {
            const card = document.createElement("article");
            card.className = "champion-card";

            const matches = matching(champion);

            if (!matches) {
                card.classList.add("dimmed");
            }

            if (chosenId === champion.id) {
                card.classList.add("chosen");
            }

            const portrait = document.createElement("img");
            portrait.className = "champion-portrait";
            portrait.src = `assets/images/${champion.id}.jpg`;
            portrait.alt = `${champion.name} portrait`;

            const name = document.createElement("h3");
            name.textContent = champion.name;

            const attributes = document.createElement("div");
            attributes.className = "champion-attributes";

            const range = champion.range === "Close-Range (Melee)"
                ? "Melee"
                : "Ranged";

            const damage = champion.damage === "Physical Attacker"
                ? "Physical"
                : "Magic";

            attributes.append(
                attribute(champion.lane, "lane-tag"),
                attribute(range, "range-tag"),
                attribute(
                    damage,
                    damage === "Physical"
                        ? "physical-tag"
                        : "magic-tag"
                )
            );

            const description = document.createElement("p");
            description.textContent = champion.description;

            const select = document.createElement("button");
            select.type = "button";

            select.textContent = !matches
                ? "Does Not Match"
                : chosenId === champion.id
                    ? "View Selected Champion"
                    : "View Champion";

            select.disabled = !matches;

            select.setAttribute(
                "aria-label",
                matches
                    ? `View ${champion.name}'s abilities`
                    : `${champion.name} does not match the current filters`
            );

            select.addEventListener("click", () => {
                chosenId = champion.id;
                draw();
                selectChampion(champion);
            });

            card.append(
                portrait,
                name,
                attributes,
                description,
                select
            );

            cardRoot.append(card);
        }
    }

    clearButton.addEventListener("click", () => {
        for (const key of Object.keys(filters)) {
            filters[key] = null;
        }

        draw();

        filterRoot.querySelector("button")?.focus();
    });

    for (const group of options) {
        const box = document.createElement("div");
        box.className = "filter-group";

        const title = document.createElement("h4");
        title.textContent = group.title;

        box.append(title);

        for (const value of group.values) {
            const button = document.createElement("button");

            button.type = "button";
            button.dataset.filter = group.key;
            button.dataset.value = value;
            button.textContent = value;

            button.setAttribute("aria-pressed", "false");

            button.addEventListener("click", () => {
                filters[group.key] =
                    filters[group.key] === value ? null : value;

                draw();
            });

            box.append(button);
        }

        filterRoot.append(box);
    }

    draw();
}