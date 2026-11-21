/**
 * Upload files to IPFS via Thirdweb storage HTTP API (no SDK).
 * Falls back to object URLs when client ID is missing (local preview only).
 */
export async function uploadFiles(files) {
  const clientId = process.env.NEXT_PUBLIC_THIRDWEB_CLIENT_ID;
  const list = Array.from(files || []);

  if (!clientId || clientId === "your-thirdweb-client-id-here") {
    return list.map((file) => URL.createObjectURL(file));
  }

  const body = new FormData();
  list.forEach((file) => body.append("file", file));

  const res = await fetch("https://storage.thirdweb.com/ipfs/upload", {
    method: "POST",
    headers: { "x-client-id": clientId },
    body,
  });

  if (!res.ok) {
    throw new Error(`IPFS upload failed (${res.status})`);
  }

  const data = await res.json();
  const uris = Array.isArray(data) ? data : data?.uris || data?.IpfsHash ? [`ipfs://${data.IpfsHash}`] : [];

  return uris.map((uri) =>
    String(uri).startsWith("ipfs://")
      ? `https://ipfs.io/ipfs/${String(uri).replace("ipfs://", "")}`
      : String(uri)
  );
}
