import { rows } from "../db.js";

const checklistItems = ["documental", "geografica", "identidad", "colindancias"];
const kinds = ["titulo", "plano", "memoria", "identidad", "colindancias"];
const documentQuery = `SELECT d.id,d.version,d.bytes,d.kind,LOWER(HEX(d.sha256)) sha256,r.actor,r.decision,r.reason
 FROM property_documents d LEFT JOIN document_reviews r ON r.id=(
 SELECT MAX(id) FROM document_reviews WHERE document_id=d.id) WHERE d.property_id=?`;

async function checklist(db, property) {
  const args = [property.id, property.current_version];
  const saved = await rows(db, "SELECT item,checked,note FROM review_checklist WHERE property_id=? AND version=? AND actor=?",
    [...args, property.validator_id]);
  const docs = await rows(db, documentQuery + " AND d.version=?", args);
  const accepted = docs.filter(doc => doc.decision === "aceptado" && doc.actor === property.validator_id).map(doc => doc.kind);
  const items = checklistItems.map(item => {
    const entry = saved.find(row => row.item === item);
    return { item, checked: Boolean(entry?.checked), note: entry?.note ?? "" };
  });
  return { version: property.current_version, items, accepted,
    complete: items.every(entry => entry.checked) && kinds.every(kind => accepted.includes(kind)) };
}

export { checklist, checklistItems, documentQuery, kinds };
