const allocation = [
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBX95NzQXHGSaXTsFBe8FmKASo5nYVx5hgi6qg8BVft00A",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDdODcaYR-iQb9oNRCcSYgPAbk53M2ejhtnM4gP1OPmvCs",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQByOk5v5mrlT5JmH2b_riodAbTogf50P3eZY5w59DeJGbk",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQAte8rEM6SoQJupOdMTz8ACAeUVZ3eBKyQOqbUyjpnoWeQ",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQB0NGzkMak9R5_2BF7VMfoqAXuDWm0r_kfDLrb-o1EQIxg",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQCvT6LkgxbXSpaQo5DkediFAb6uOdFVRbSxq4bB0XcgZJc",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQD3IGn30Nq3RoH7B5p4CYOdAQ03Yl_afEfMQT1NpSrr2-Q",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQAaB6yoDyUXSIEHPzDx3DhiAQysN_ZVX8jZzYKAWqNXTrA",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDCtJMSARgWQolqCOk-F-pVAbInp1zwi2HOKWSvnzH-jRQ",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBZX945BlF0T4viaMCfPsRZAefuicbiEHWd-_2OZMh_-qU",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDbP0AoLH7DTryyl2oDzyb4AQccqel2pzpKjjSWu_173ss",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDbtvLsstxDR6n3MOo8emykAZ4iQYoh0G4WPdXagHdOGeo",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQAMp4E7O4y2QKRIFUdM22ycAfZ08J1CxfAQyY6kxmf_QzE",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDuIujdg_L5RqlCq2L5EhzlAXAU1ctOGZDeIhwcP6nMZ7E",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDL5ZeeFXrTTZJ3gvIF0SYnAcKehce4PLe1Htv58s2yp5A",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBevXiSvg5nQ7RkPbCTHkdIATV8hpnD4lJaw33vqeRW-J0"
];
const architecture = [
  "https://1drv.ms/i/c/b773f22a67c093e3/IQAHMcsmRqw3T5aGb06WwBQWAd99TwNBspQ0LpmF9tsHxz0",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBIBSVfd6ghTZU6l-zYus5vAQv3KerOqa3HlTE7xr-fUmA",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDDIoQCBXZVTpoJ4ADPwzZdARGZCo_tZsa4iG94awcnex0",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBPssnOi-GNTakxxYhUvFaFAcXkni7KSKpC8pEmI_e5hU4",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQCc0tqLEEzQSKEeHk_Y--rgAZUpuKy3TTOPeDYNz1_-SMU",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQCsNo6XjxHSQYSHFxQ6bRscAZpwWawgOtzNqLmiYf4bWuA",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQC-jLDO-SWyRade0DRYTiw_AU-zg8KrZiu3JzubkVcK_sI",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBmuQY4KJNMTJYdq0IM_cGAAS-wC9IL2LAbT_8U7wtVV34",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQCPHgjBaA-VTK5QPM15Soq5AesHwfCIl1uNQ8XUS2-6gtU",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBHuzDlQUydSYtjkM1vyJJ2ASkH0G6ojqKzK9Xm9erLrqc",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBBLeYw8aB-S4yJ0yLewVwGAe8udsnlYIK-yoxsVZPckEk",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQA6aq2aBZ4IQqqbbMNw9WwkAcaJgUlNvwTrf9KByZ_XQmk",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBO1BFS1mEZRrRG6yYlYwPuAQ9ET-qe3-0fhDLmNQJo-1I"
];
export default async function handler(req, res) {
  const kind = String(req.query.kind || "");
  const page = Number(req.query.page);
  const list = kind === "allocation" ? allocation : kind === "architecture" ? architecture : null;
  if (!list || !Number.isInteger(page) || page < 1 || page > list.length) {
    res.status(400).send("Invalid plan image");
    return;
  }
  try {
    const upstream = await fetch(list[page - 1] + "?download=1", {
      redirect: "follow",
      headers: { Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8" }
    });
    if (!upstream.ok) {
      res.status(502).send("Plan source returned " + upstream.status);
      return;
    }
    const type = upstream.headers.get("content-type") || "application/octet-stream";
    if (!type.toLowerCase().startsWith("image/")) {
      res.status(502).send("Plan source did not return an image (" + type + ")");
      return;
    }
    const bytes = Buffer.from(await upstream.arrayBuffer());
    res.setHeader("Content-Type", type);
    res.setHeader("Content-Length", String(bytes.length));
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    res.status(200).send(bytes);
  } catch (error) {
    res.status(502).send("Plan image fetch failed");
  }
}
