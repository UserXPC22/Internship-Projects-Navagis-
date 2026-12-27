const API_URL = import.meta.env.VITE_APPS_SCRIPT_URL;

/**
 * Fetch and map all demo records from Google Sheets
 */
export async function fetchSheetRows() {
  const response = await fetch(API_URL);
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  const rawData = await response.json();
  
  return rawData.map((row, index) => ({
    id: row['id'] || `demo-${index}`,
    region: row['Region'] || 'ALL',
    category: row['Category'] || 'Uncategorized',
    name: row['Name'] || 'Untitled Demo',
    description: row['Description'] || '',
    howto: row['How-To'] || '',
    url: row['URL'] || '',
    status: row['Status'] || 'Active',
    username: row['Username'] || '',
    password: row['Password'] || '',
    apis: row['Google APIs'] || '',
    thumbnail: row['Thumbnail'] || '',
    remarks: row['Remarks'] || '',
    repo: row['Github Repo'] || '',
    maintainer: row['Maintainer'] || ''
  }));
}

/**
 * Append or update a demo record in Google Sheets via POST
 * Maps state values directly to expected Google Sheet header keys
 */
export async function saveDemoRow(formData) {
  const payload = {
    'id': formData.id || '',
    'Region': formData.Region ?? formData.region ?? 'ALL',
    'Category': formData.Category ?? formData.category ?? '',
    'Name': formData.Name ?? formData.name ?? '',
    'Description': formData.Description ?? formData.description ?? '',
    'How-To': formData['How-To'] ?? formData.howto ?? '',
    'URL': formData.URL ?? formData.url ?? '',
    'Status': formData.Status ?? formData.status ?? 'Active',
    'Username': formData.Username ?? formData.username ?? '',
    'Password': formData.Password ?? formData.password ?? '',
    'Google APIs': formData['Google APIs'] ?? formData.apis ?? '',
    'Thumbnail': formData.Thumbnail ?? formData.thumbnail ?? '',
    'Remarks': formData.Remarks ?? formData.remarks ?? '',
    'Github Repo': formData['Github Repo'] ?? formData.repo ?? '',
    'Maintainer': formData.Maintainer ?? formData.maintainer ?? ''
  };

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      mode: 'cors',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8', // Prevents CORS preflight OPTIONS check
      },
      body: JSON.stringify(payload),
    });

    // Try parsing JSON if available
    let result = {};
    try {
      result = await response.json();
    } catch (e) {
      // If Apps Script redirected without accessible JSON body, assume success if HTTP status is OK
      if (response.ok) {
        return { status: 'success' };
      }
    }

    if (result.status === 'error') {
      throw new Error(result.message || 'Error returned from Apps Script');
    }

    return result;
  } catch (error) {
    console.error('API Save Error:', error);
    throw error;
  }
}