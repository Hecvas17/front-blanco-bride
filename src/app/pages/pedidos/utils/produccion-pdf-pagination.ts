interface ProductionPageOptions {
    captureWidth: number;
    pageHeight: number;
}

interface SectionPageParts {
    section: HTMLElement;
    body: HTMLTableSectionElement;
}

/** Construye páginas DOM independientes para que las filas nunca se corten al capturar. */
export function construirPaginasProduccion(sheet: HTMLElement, options: ProductionPageOptions): HTMLElement[] {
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
    let currentPage = crearPagina(true);

    function crearPagina(incluirCabecera: boolean): HTMLElement {
        const page = source.cloneNode(false) as HTMLElement;
        page.classList.add('pdf-export-mode');
        page.style.width = `${options.captureWidth}px`;
        page.style.minWidth = `${options.captureWidth}px`;
        page.style.maxWidth = `${options.captureWidth}px`;
        page.style.boxSizing = 'border-box';
        page.style.minHeight = '0';
        page.style.margin = '0';
        page.style.boxShadow = 'none';
        if (incluirCabecera) {
            if (header) page.appendChild(header.cloneNode(true));
            if (meta) page.appendChild(meta.cloneNode(true));
        }
        pages.push(page);
        return page;
    }

    function nuevaPagina(): HTMLElement {
        currentPage = crearPagina(false);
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

    function agregarFila(sectionSource: HTMLElement, row: HTMLTableRowElement, parts: SectionPageParts): SectionPageParts {
        parts.body.appendChild(row.cloneNode(true));
        if (currentPage.scrollHeight <= options.pageHeight || parts.body.children.length === 1 && currentPage.children.length === 1) return parts;

        parts.body.removeChild(parts.body.lastElementChild!);
        if (!parts.body.children.length) parts.section.remove();
        const nextParts = crearSeccion(sectionSource);
        nuevaPagina().appendChild(nextParts.section);
        nextParts.body.appendChild(row.cloneNode(true));
        return nextParts;
    }

    sections.forEach((sectionSource) => {
        const rows = contenidoDeTabla(sectionSource);
        if (!rows.length) return;
        let parts = crearSeccion(sectionSource);
        currentPage.appendChild(parts.section);
        rows.forEach((row) => {
            parts = agregarFila(sectionSource, row, parts);
        });
    });

    trailingBlocks.forEach((block) => {
        const copy = block.cloneNode(true) as HTMLElement;
        currentPage.appendChild(copy);
        if (currentPage.scrollHeight > options.pageHeight && currentPage.children.length > 1) {
            currentPage.removeChild(copy);
            nuevaPagina().appendChild(copy);
        }
    });

    return pages;
}
