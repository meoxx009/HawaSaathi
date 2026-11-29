import '@testing-library/jest-dom/vitest';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { OfficialHealthGuidanceSection } from '@/components/OfficialHealthGuidanceSection';
import {
  OFFICIAL_HEALTH_GUIDANCE,
  isGenericHomepageUrl,
  isVerifiedOfficialGuidanceItem,
  resolveOfficialHealthGuidance,
} from '@/data/healthGuidance';
import { OfficialHealthGuidanceItem } from '@/types/hawasaathi';

describe('OfficialHealthGuidanceSection & verification gate', () => {
  it('starts collapsed by default with accessible button, aria-expanded, aria-controls, region, and toggle behavior', () => {
    render(<OfficialHealthGuidanceSection lang="en" />);

    const toggle = screen.getByRole('button', {
      name: /Official health guidance/i,
    });
    expect(toggle).toHaveAttribute('type', 'button');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    const panelId = toggle.getAttribute('aria-controls');
    expect(panelId).toBeTruthy();
    const region = document.getElementById(panelId!);
    expect(region).toHaveAttribute('role', 'region');
    expect(region).toHaveAttribute('aria-labelledby', toggle.id);
    expect(region).toHaveAttribute('hidden');

    // Panel content must NOT be mounted while collapsed
    expect(
      screen.queryByTestId('official-guidance-card-SRC-NCDC-NPCCHH-2022')
    ).not.toBeInTheDocument();

    // Keyboard focusable trigger expands and collapses cleanly
    toggle.focus();
    expect(toggle).toHaveFocus();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(region).not.toHaveAttribute('hidden');
    expect(
      screen.getByTestId('official-guidance-card-SRC-NCDC-NPCCHH-2022')
    ).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(region).toHaveAttribute('hidden');
    expect(
      screen.queryByTestId('official-guidance-card-SRC-NCDC-NPCCHH-2022')
    ).not.toBeInTheDocument();
  });

  it('displays reviewed official document links, organizations, pub/review dates, limitations, and non-medical disclaimer when expanded', () => {
    render(<OfficialHealthGuidanceSection lang="en" />);

    fireEvent.click(
      screen.getByRole('button', { name: /Official health guidance/i })
    );

    const region = screen.getByRole('region', {
      name: /Official health guidance/i,
    });
    expect(region).toHaveTextContent(/not a diagnosis, personal risk prediction/i);
    expect(region).toHaveTextContent(/Does not guarantee protection or replace a qualified clinician/i);

    for (const item of OFFICIAL_HEALTH_GUIDANCE) {
      const card = screen.getByTestId(`official-guidance-card-${item.id}`);
      expect(card).toHaveTextContent(item.organization.en);
      expect(card).toHaveTextContent(item.publishedDate.en);
      expect(card).toHaveTextContent(item.reviewedDate);
      expect(card).toHaveTextContent(item.applicabilityAndLimitation.en);
      expect(card).toHaveTextContent(/Informational|Educational|Reference/i);

      const link = card.querySelector('a');
      expect(link).toHaveAttribute('href', item.documentUrl);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(isGenericHomepageUrl(item.documentUrl)).toBe(false);
    }
  });

  it('rejects generic homepages, unverified entries, and medical/dosage/guarantee claims and shows "Guidance source not verified"', () => {
    expect(isGenericHomepageUrl('https://www.mohfw.gov.in/')).toBe(true);
    expect(isGenericHomepageUrl('https://caqm.nic.in/')).toBe(true);
    expect(isGenericHomepageUrl('https://www.who.int/')).toBe(true);
    expect(
      isGenericHomepageUrl('https://airquality.cpcb.gov.in/AQI_India/')
    ).toBe(true);
    expect(
      isGenericHomepageUrl('https://ncdc.mohfw.gov.in/uploads/pdf/air4.pdf')
    ).toBe(false);

    const invalidCandidates: OfficialHealthGuidanceItem[] = [
      {
        ...OFFICIAL_HEALTH_GUIDANCE[0],
        id: 'GENERIC-HOMEPAGE',
        documentUrl: 'https://www.mohfw.gov.in/',
      },
      {
        ...OFFICIAL_HEALTH_GUIDANCE[0],
        id: 'UNVERIFIED-DRAFT',
        verified: false,
      },
      {
        ...OFFICIAL_HEALTH_GUIDANCE[0],
        id: 'UNSAFE-DOSAGE',
        educationalSummary: {
          en: 'Stop taking your inhaler and take a double dosage instead.',
          hi: 'अपनी दवा बंद करें और खुराक बढ़ाएं।',
        },
      },
    ];

    for (const candidate of invalidCandidates) {
      expect(isVerifiedOfficialGuidanceItem(candidate)).toBe(false);
    }
    const resolved = resolveOfficialHealthGuidance(invalidCandidates);
    expect(resolved.hasVerifiedGuidance).toBe(false);
    expect(resolved.unverifiedCount).toBe(3);

    render(
      <OfficialHealthGuidanceSection lang="en" items={invalidCandidates} />
    );

    const toggle = screen.getByRole('button', {
      name: /Official health guidance/i,
    });
    expect(toggle).toHaveTextContent(/Guidance source not verified/i);

    fireEvent.click(toggle);
    expect(
      screen.getByTestId('official-guidance-unverified')
    ).toHaveTextContent(/Guidance source not verified/i);
    expect(
      screen.queryByTestId('official-guidance-card-GENERIC-HOMEPAGE')
    ).not.toBeInTheDocument();
  });

  it('preserves matching organizations, exact links, publication/review dates, and limitations across EN and HI', () => {
    const { rerender } = render(<OfficialHealthGuidanceSection lang="en" />);
    fireEvent.click(
      screen.getByRole('button', { name: /Official health guidance/i })
    );

    const enLinks = screen
      .getAllByRole('link')
      .map((el) => el.getAttribute('href'));
    expect(enLinks).toEqual(
      OFFICIAL_HEALTH_GUIDANCE.map((item) => item.documentUrl)
    );

    rerender(<OfficialHealthGuidanceSection lang="hi" />);
    const hiRegion = screen.getByRole('region', {
      name: /आधिकारिक स्वास्थ्य मार्गदर्शन/i,
    });
    expect(hiRegion).toHaveTextContent(/यह सुरक्षा की गारंटी नहीं देता|चिकित्सक/i);

    const hiLinks = screen
      .getAllByRole('link')
      .map((el) => el.getAttribute('href'));
    expect(hiLinks).toEqual(enLinks);

    for (const item of OFFICIAL_HEALTH_GUIDANCE) {
      const hiCard = screen.getByTestId(`official-guidance-card-${item.id}`);
      expect(hiCard).toHaveTextContent(item.organization.hi);
      expect(hiCard).toHaveTextContent(item.publishedDate.hi);
      expect(hiCard).toHaveTextContent(item.reviewedDate);
      expect(hiCard).toHaveTextContent(item.applicabilityAndLimitation.hi);
    }
  });
});
