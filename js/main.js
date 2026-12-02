import { initRoster } from "./roster.js";
import { initInspector } from "./inspector.js";
import { initSandbox } from "./sandbox.js";
import { initOffensive } from "./offensive.js";
import { initProgression } from "./progression.js";

const rosterButton = document.getElementById("roster-btn");
const abilitiesButton = document.getElementById("abilities-btn");
const sandboxButton = document.getElementById("sandbox-btn");

const rosterPage = document.getElementById("roster-page");
const abilitiesPage = document.getElementById("abilities-page");
const sandboxPage = document.getElementById("sandbox-page");

const pages = {
    roster: rosterPage,
    abilities: abilitiesPage,
    sandbox: sandboxPage
};

const buttons = {
    roster: rosterButton,
    abilities: abilitiesButton,
    sandbox: sandboxButton
};

const modePages = {
    defensive: document.getElementById("defensive-mode"),
    offensive: document.getElementById("offensive-mode"),
    progression: document.getElementById("progression-mode")
};

const modeButtons = {
    defensive: document.getElementById("defensive-mode-btn"),
    offensive: document.getElementById("offensive-mode-btn"),
    progression: document.getElementById("progression-mode-btn")
};

let selectedChampion = null;

for (const [name, button] of Object.entries(buttons)) {
    button.setAttribute("aria-controls", pages[name].id);
}

function showMode(mode) {
    if (!modePages[mode]) {
        return;
    }

    for (const [name, panel] of Object.entries(modePages)) {
        const active = name === mode;

        panel.hidden = !active;

        modeButtons[name].classList.toggle(
            "active",
            active
        );

        modeButtons[name].setAttribute(
            "aria-pressed",
            String(active)
        );
    }
}

for (const [name, button] of Object.entries(modeButtons)) {
    button.addEventListener("click", () => {
        showMode(name);
    });
}

function showPage(page, moveFocus = true) {
    if (!pages[page]) {
        return;
    }

    if (page !== "roster" && !selectedChampion) {
        return;
    }

    for (const [name, section] of Object.entries(pages)) {
        const active = name === page;

        section.hidden = !active;
        buttons[name].classList.toggle("active", active);

        if (active) {
            buttons[name].setAttribute(
                "aria-current",
                "page"
            );
        } else {
            buttons[name].removeAttribute("aria-current");
        }
    }

    if (moveFocus) {
        const heading = pages[page].querySelector("h2");

        if (heading) {
            heading.tabIndex = -1;
            heading.focus({ preventScroll: true });
        }
    }

    window.scrollTo(0, 0);
}

function updateNavigation() {
    const hasChampion = selectedChampion !== null;

    abilitiesButton.disabled = !hasChampion;
    sandboxButton.disabled = !hasChampion;
}

rosterButton.addEventListener("click", () => {
    showPage("roster");
});

abilitiesButton.addEventListener("click", () => {
    showPage("abilities");
});

sandboxButton.addEventListener("click", () => {
    showPage("sandbox");
});

document.getElementById("sandbox-back")
    .addEventListener("click", () => {
        showPage("abilities");
    });

document.getElementById("sandbox-roster")
    .addEventListener("click", () => {
        showPage("roster");
    });

function selectChampion(
    champion,
    openInspector,
    updateSandbox,
    updateOffensive
) {
    selectedChampion = champion;

    openInspector(champion);
    updateSandbox(champion);
    updateOffensive(champion);

    showMode("defensive");
    updateNavigation();
    showPage("abilities");
}

async function loadJSON(path) {
    const response = await fetch(path);

    if (!response.ok) {
        throw new Error(`Failed to load ${path}`);
    }

    return response.json();
}

async function start() {
    try {
        const [
            champions,
            items,
            scenarios,
            offensiveItems,
            recipes
        ] = await Promise.all([
            loadJSON("data/champions.json"),
            loadJSON("data/items.json"),
            loadJSON("data/scenarios.json"),
            loadJSON("data/offensive-items.json"),
            loadJSON("data/recipes.json")
        ]);

        const openInspector = initInspector(
            document.getElementById("ability-inspector"),
            () => showPage("sandbox"),
            () => showPage("roster")
        );

        const updateSandbox = initSandbox(
            document.getElementById("sandbox-content"),
            items,
            scenarios
        );

        const updateOffensive = initOffensive(
            document.getElementById("offensive-content"),
            offensiveItems,
            items,
            scenarios
        );

        initProgression(
            document.getElementById("progression-content"),
            recipes
        );

        initRoster(
            document.querySelector(".filter-grid"),
            document.querySelector(".champion-grid"),
            champions,
            champion => {
                selectChampion(
                    champion,
                    openInspector,
                    updateSandbox,
                    updateOffensive
                );
            }
        );

        updateNavigation();
        showMode("defensive");
        showPage("roster", false);

    } catch (error) {
        console.error(error);

        const banner = document.createElement("p");
        banner.className = "error-banner";
        banner.setAttribute("role", "alert");

        banner.textContent =
            "Unable to load project data. " +
            "Please open index.html using Live Server.";

        document.querySelector("main").prepend(banner);
    }
}

start();