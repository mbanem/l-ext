import { mount, unmount } from 'svelte';
import App from './App.svelte';

const app = mount(App, {
	target: document.getElementById('app')!,
});
// Optional: expose for cleanup / HMR in dev
if (import.meta.hot) {
	console.log('[main] disposing');
	import.meta.hot.accept();
	import.meta.hot.dispose(() => unmount(app));
}
export default app;
