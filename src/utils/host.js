import os from 'os';

function normalize(address = '') {
    return address.replace(/^::ffff:/, '');
}

function isLoopback(address) {
    return address === '127.0.0.1' || address === '::1' || address.startsWith('127.');
}

/** Every IP this computer has (Wi-Fi, Ethernet, VPN...), so a request from any of them counts as local. */
function ownAddresses() {
    const addresses = new Set(['127.0.0.1', '::1']);

    for (const ifaces of Object.values(os.networkInterfaces())) {
        for (const iface of ifaces ?? []) addresses.add(normalize(iface.address));
    }

    return addresses;
}

/**
 * True when the request comes from the computer running the server. Used for actions that
 * reach outside the shared folder (browsing the disk, changing the shared folder), which must
 * not be available to other devices on the network.
 *
 * Behind a proxy on this same computer (the Vite dev server), the real client is taken from
 * X-Forwarded-For. That header is only trusted when the direct peer is local: a device on the
 * network can't pretend to be local by sending it.
 */
export function isHostRequest(req) {
    let address = normalize(req.socket?.remoteAddress);

    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded && isLoopback(address)) {
        address = normalize(String(forwarded).split(',')[0].trim());
    }

    return isLoopback(address) || ownAddresses().has(address);
}
