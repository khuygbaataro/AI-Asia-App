// Android апп (twa/) болон сайт хоёр бие биеэ таних тохиргоо. Зөрвөл апп дээр хөтчийн хаягийн мөр гарна.
import assetlinks from '../public/.well-known/assetlinks.json';
import { readText } from './readText';

describe('android app link', () => {
  const gradle = readText('twa/app/build.gradle');

  it('the site trusts exactly the app we build', () => {
    expect(assetlinks).toHaveLength(1);
    const { target, relation } = assetlinks[0]!;
    expect(relation).toContain('delegate_permission/common.handle_all_urls');
    expect(gradle).toContain(`applicationId '${target.package_name}'`);
    expect(target.sha256_cert_fingerprints[0]).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  });

  it('the signing key stays in the git-ignored private folder', () => {
    expect(gradle).toContain("../private/amar-signing.properties");
    expect(gradle).toContain("../private/amar-release.jks");
    expect(gradle).not.toMatch(/storePassword\s+['"]/);
    expect(readText('.gitignore')).toContain('private/');
  });
});
