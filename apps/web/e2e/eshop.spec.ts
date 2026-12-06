import { test, expect } from '@playwright/test';

test('home dan halaman produk menampilkan kartu produk (SSR)', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('link', { name: 'Maranatha', exact: true })).toBeVisible();
	await expect(page.locator('a[href^="/products/"]').first()).toBeVisible();

	await page.goto('/products');
	await expect(page.getByRole('heading', { name: 'Semua Produk' })).toBeVisible();
	await expect(page.locator('a[href^="/products/"]').first()).toBeVisible();
});

test('tambah ke cart menambah badge dan tersimpan setelah reload', async ({ page }) => {
	await page.goto('/products');
	await page.locator('a[href^="/products/"]').first().click();

	await expect(page.locator('nav').getByRole('link', { name: 'Login' })).toBeVisible();
	await page.getByRole('button', { name: 'Tambah ke Cart' }).click();
	await expect(page.getByTestId('cart-badge')).toHaveText('1');

	// Reload halaman untuk memastikan state cart tersimpan di localStorage
	await page.reload();
	await expect(page.getByTestId('cart-badge')).toHaveText('1');
});

test.describe.serial('alur checkout dan approve admin', () => {
	let orderPath = '';

	test('checkout order mengarah ke /order/:code dengan status pending dan instruksi transfer', async ({
		page
	}) => {
		await page.goto('/products');
		await page.locator('a[href^="/products/"]').first().click();
		await expect(page.locator('nav').getByRole('link', { name: 'Login' })).toBeVisible();
		await page.getByRole('button', { name: 'Tambah ke Cart' }).click();
		await expect(page.getByTestId('cart-badge')).toHaveText('1');

		await page.goto('/checkout');
		await expect(page.locator('#name')).toBeVisible();
		await page.locator('#name').fill('Budi Mahasiswa');
		await page.locator('#email').fill('budi.e2e@example.com');
		await page.locator('#phone').fill('081234567890');
		await page.locator('#address').fill('Jl. Surya Sumantri No. 65, Bandung');
		await page.getByRole('button', { name: 'Buat Pesanan' }).click();

		await expect(page).toHaveURL(/\/order\/ORD-/);
		orderPath = new URL(page.url()).pathname;

		await expect(page.getByText('Menunggu Pembayaran')).toBeVisible();
		await expect(page.getByText('Instruksi Pembayaran')).toBeVisible();
	});

	test('admin login dan approve order membuat status menjadi paid', async ({ page }) => {
		const orderCode = orderPath.replace('/order/', '');

		await page.goto('/admin');
		await expect(page.locator('#password')).toBeVisible();
		await page.locator('#password').fill(process.env.ADMIN_PASSWORD ?? 'admin123');
		await page.getByRole('button', { name: 'Masuk' }).click();

		const orderRow = page.locator('div.p-4', { hasText: orderCode });
		await expect(orderRow).toBeVisible();
		await orderRow.getByRole('button', { name: 'Approve' }).click();
		await expect(orderRow).toBeHidden();

		await page.goto(orderPath);
		await expect(page.getByText('Sudah Dibayar')).toBeVisible();
	});
});

test('register member baru, logout, lalu login kembali', async ({ page }) => {
	const email = `mhs-${Date.now()}@example.com`;
	const name = 'Siti Test';
	const password = 'password123';

	await page.goto('/register');
	await expect(page.locator('nav').getByRole('link', { name: 'Login' })).toBeVisible();
	await page.locator('#name').fill(name);
	await page.locator('#email').fill(email);
	await page.locator('#password').fill(password);
	await page.getByRole('button', { name: 'Daftar' }).click();

	await expect(page).toHaveURL('/');
	await expect(page.getByText(name)).toBeVisible();

	await page.getByRole('button', { name: 'Logout' }).click();
	await expect(page.locator('nav').getByRole('link', { name: 'Login' })).toBeVisible();

	await page.goto('/login');
	await expect(page.locator('nav').getByRole('link', { name: 'Login' })).toBeVisible();
	await page.locator('#email').fill(email);
	await page.locator('#password').fill(password);
	await page.getByRole('button', { name: 'Login' }).click();

	await expect(page).toHaveURL('/');
	await expect(page.getByText(name)).toBeVisible();
});
