interface ProductionPageOptions {
    captureWidth: number;
    pageHeight: number;
}

interface SectionPageParts {
    section: HTMLElement;
    body: HTMLTableSectionElement;
}

function esperarLayout(): Promise<void> {
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

/** Construye páginas DOM independientes y mide cada una ya insertada en el documento. */
export async function construirPaginasProduccion(sheet: HTMLElement, options: ProductionPageOptions): Promise<HTMLElement[]> {
    const source = sheet.cloneNode(true) as HTMLElement;
    const children = Array.from(source.children) as HTMLElement[];
    const header = children.find((child) => child.classList.contains('document-header'));
    const meta = children.find((child) => child.classList.contains('document-meta'));
    const sections = children.filter((child) => child.classList.contains('document-section'));
    const trailingBlocks = children.filter((child) =>
        child.classList.contains('design-details') ||
        child.classList.contains('reference-block') ||
        child.classList.contains('financial-summary') ||
        child.classList.contains('document-footer')
    );
    const pages: HTMLElement[] = [];
    const measureHost = document.createElement('div');
    measureHost.style.position = 'fixed';
    measureHost.style.left = '-100000px';
    measureHost.style.top = '0';
    measureHost.style.width = `${options.captureWidth}px`;
    measureHost.style.background = '#fff';
    measureHost.style.pointerEvents = 'none';
    document.body.appendChild(measureHost);

    let currentPage = crearPagina();

    function crearPagina(): HTMLElement {
        const page = source.cloneNode(false) as HTMLElement;
        page.classList.add('pdf-export-mode');
        page.style.width = `${options.captureWidth}px`;
        page.style.minWidth = `${options.captureWidth}px`;
        page.style.maxWidth = `${options.captureWidth}px`;
        page.style.boxSizing = 'border-box';
        page.style.minHeight = '0';
        page.style.margin = '0';
        page.style.boxShadow = 'none';
        if (header) page.appendChild(header.cloneNode(true));
        if (meta) page.appendChild(meta.cloneNode(true));
        pages.push(page);
        measureHost.appendChild(page);
        return page;
    }

    function nuevaPagina(): HTMLElement {
        currentPage = crearPagina();
        return currentPage;
    }

    function crearSeccion(sectionSource: HTMLElement): SectionPageParts {
        const section = sectionSource.cloneNode(false) as HTMLElement;
        const heading = sectionSource.querySelector<HTMLElement>(':scope > .document-section-heading');
        const wrapperSource = sectionSource.querySelector<HTMLElement>(':scope > .document-table-wrapper');
        const tableSource = sectionSource.querySelector<HTMLTableElement>('.document-table');
        if (heading) section.appendChild(heading.cloneNode(true));
        if (!wrapperSource || !tableSource) return { section, body: document.createElement('tbody') };

        const wrapper = wrapperSource.cloneNode(false) as HTMLElement;
        const table = tableSource.cloneNode(false) as HTMLTableElement;
        const tableHead = tableSource.querySelector('thead');
        const tableBody = document.createElement('tbody');
        if (tableHead) table.appendChild(tableHead.cloneNode(true));
        table.appendChild(tableBody);
        wrapper.appendChild(table);
        section.appendChild(wrapper);
        return { section, body: tableBody };
    }

    function contenidoDeTabla(sectionSource: HTMLElement): HTMLTableRowElement[] {
        return Array.from(sectionSource.querySelectorAll<HTMLTableRowElement>('tbody > tr')).filter((row) => !row.querySelector('.empty-line'));
    }

    async function agregarFila(sectionSource: HTMLElement, row: HTMLTableRowElement, parts: SectionPageParts): Promise<SectionPageParts> {
        parts.body.appendChild(row.cloneNode(true));
        await esperarLayout();
        const esPrimeraFilaDePagina = parts.body.children.length === 1 && currentPage.querySelectorAll('.document-table tbody > tr').length === 1;
        if (currentPage.scrollHeight <= options.pageHeight || esPrimeraFilaDePagina && currentPage.children.length <= 3) return parts;

        parts.body.removeChild(parts.body.lastElementChild!);
        if (!parts.body.children.length) parts.section.remove();
        const nextParts = crearSeccion(sectionSource);
        nuevaPagina().appendChild(nextParts.section);
        nextParts.body.appendChild(row.cloneNode(true));
        await esperarLayout();
        return nextParts;
    }

    try {
        for (const sectionSource of sections) {
            const rows = contenidoDeTabla(sectionSource);
            if (!rows.length) continue;
            let parts = crearSeccion(sectionSource);
            currentPage.appendChild(parts.section);
            for (const row of rows) {
                parts = await agregarFila(sectionSource, row, parts);
            }
        }

        for (const block of trailingBlocks) {
            const copy = block.cloneNode(true) as HTMLElement;
            currentPage.appendChild(copy);
            await esperarLayout();
            if (currentPage.scrollHeight > options.pageHeight && currentPage.children.length > 3) {
                currentPage.removeChild(copy);
                nuevaPagina().appendChild(copy);
                await esperarLayout();
            }
        }

        pages.forEach((page, index) => {
            const hoja = page.querySelector<HTMLElement>('.document-meta div:last-child strong');
            if (hoja) hoja.textContent = `${index + 1} DE ${pages.length}`;
        });
        await esperarLayout();
        return pages;
    } finally {
        measureHost.remove();
    }
}
