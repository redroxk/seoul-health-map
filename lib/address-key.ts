// Only complete road + building numbers are comparable. Do not match a road centroid.
export function addressKey(address:string):string|null {
 const value=address.normalize('NFKC');
 const district=value.match(/([가-힣]+구)(?:\s|$)/)?.[1];
 const road=value.match(/([가-힣A-Za-z0-9·.]+(?:대로|로|길))\s+(?:지하\s*)?(\d+(?:-\d+)?)(?=$|[\s,(]|번지)/);
 return district&&road?`${district}|${road[1]}|${road[2]}`:null;
}
