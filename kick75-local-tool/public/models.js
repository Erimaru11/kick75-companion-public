const keyboards = {
  kick75: { name: "Kick75", productId: 0x32d5, path: "/" },
  air75v2: { name: "Air75 V2", productId: 0x3246, path: "/air75v2.html" },
  air60v2: { name: "Air60 V2", productId: 0x3255 },
  air96v2: { name: "Air96 V2", productId: 0x3266 },
  halo75v2: { name: "Halo75 V2", productId: 0x32f5 },
  halo96v2: { name: "Halo96 V2", productId: 0x3302 },
  gem80: { name: "Gem80", productId: 0x3275 }
};

function viaFilter(model) {
  return { vendorId: 0x19f5, productId: model.productId, usagePage: 0xff60, usage: 0x61 };
}

function matchesKeyboard(device, model) {
  const filter = viaFilter(model);
  return device && device.vendorId === filter.vendorId && device.productId === filter.productId &&
    device.collections.some(c => c.usagePage === filter.usagePage && c.usage === filter.usage);
}

for (const model of Object.values(keyboards)) {
  if (!model.path || !document.querySelector("#models")) continue;
  const link = document.createElement("a");
  link.href = model.path;
  link.textContent = model.name;
  if (location.pathname === model.path || (location.pathname === "/index.html" && model === keyboards.kick75)) {
    link.setAttribute("aria-current", "page");
  }
  document.querySelector("#models").append(link);
}
