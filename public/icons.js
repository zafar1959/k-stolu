const paths={
 settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3 1-1h4l1 2 3 1 2 1 1 4-2 2 1 3-1 3-3 1-2 2h-4l-2-2-3-1-2-3 1-3-1-2 1-4 3-1z"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',edit:'<path d="m4 20 4-1L20 7l-4-4L4 15zM13 6l4 4"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',book:'<path d="M3 5q5-2 9 2 4-4 9-2v14q-5-2-9 1-4-3-9-1zM12 7v13"/>',
 heart:'<path d="M12 20 4 12C-1 5 7 0 12 7c5-7 13-2 8 5z"/>',bag:'<path d="M4 8h16l-1 12H5zM8 9V7a4 4 0 0 1 8 0v2"/>',
 share:'<path d="M12 15V3m-4 4 4-4 4 4M6 11H4v10h16V11h-2"/>',check:'<path d="m4 12 5 5L20 6"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'
};
export const icon = name => '<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
